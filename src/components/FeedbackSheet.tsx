import { useId, useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as RadioGroup from '@radix-ui/react-radio-group';
import { Bug, Lightbulb, PaperPlaneTilt, WarningCircle, X } from '@phosphor-icons/react';
import type { ThemeChoice } from '../hooks/useTheme';
import type { PlatformInfo } from '../lib/pushClient';
import { ScrollPanel } from './ScrollPanel';

const WEB3FORMS_ENDPOINT = 'https://api.web3forms.com/submit';
const WEB3FORMS_ACCESS_KEY =
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_WEB3FORMS_KEY?.trim() ||
  '99dba132-ea06-4381-b22c-67c38784a09b';
const COOLDOWN_STORAGE_KEY = 'waitwhat-feedback-last-sent';
const SUBMIT_COOLDOWN_MS = 60 * 1000;

export type FeedbackType = 'issue' | 'suggestion';

interface FeedbackSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  platform: PlatformInfo;
  theme: ThemeChoice;
  isOffline: boolean;
  onNotify: (msg: string) => void;
}

interface TouchedState {
  title: boolean;
  details: boolean;
  email: boolean;
}

const INITIAL_TOUCHED: TouchedState = { title: false, details: false, email: false };

function isValidOptionalEmail(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function FeedbackSheet({
  open,
  onOpenChange,
  platform,
  theme,
  isOffline,
  onNotify,
}: FeedbackSheetProps) {
  const idPrefix = useId();
  const [kind, setKind] = useState<FeedbackType>('issue');
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [botcheck, setBotcheck] = useState('');

  const [touched, setTouched] = useState<TouchedState>(INITIAL_TOUCHED);
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const titleClean = title.trim();
  const detailsClean = details.trim();
  const emailClean = email.trim();

  const titleInvalid = (touched.title || attemptedSubmit) && titleClean.length < 4;
  const detailsInvalid = (touched.details || attemptedSubmit) && detailsClean.length < 10;
  const emailInvalid = (touched.email || attemptedSubmit) && !isValidOptionalEmail(emailClean);

  const titleId = `${idPrefix}-title`;
  const titleHintId = `${idPrefix}-title-hint`;
  const titleErrorId = `${idPrefix}-title-error`;
  const detailsId = `${idPrefix}-details`;
  const detailsHintId = `${idPrefix}-details-hint`;
  const detailsErrorId = `${idPrefix}-details-error`;
  const nameId = `${idPrefix}-name`;
  const emailId = `${idPrefix}-email`;
  const emailHintId = `${idPrefix}-email-hint`;
  const emailErrorId = `${idPrefix}-email-error`;

  function resetForm() {
    setTitle('');
    setDetails('');
    setName('');
    setEmail('');
    setBotcheck('');
    setTouched(INITIAL_TOUCHED);
    setAttemptedSubmit(false);
    setSubmitError(null);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAttemptedSubmit(true);
    setSubmitError(null);

    // Honeypot trap: silently succeed for bots without sending anything
    if (botcheck.trim()) {
      resetForm();
      onOpenChange(false);
      return;
    }

    if (titleClean.length < 4 || detailsClean.length < 10 || !isValidOptionalEmail(emailClean)) {
      const form = e.currentTarget;
      const firstBad = form.querySelector<HTMLElement>('[aria-invalid="true"], :invalid');
      firstBad?.focus();
      return;
    }

    if (isOffline) {
      setSubmitError('You appear to be offline. Reconnect and send this again.');
      return;
    }

    try {
      const lastSent = Number(localStorage.getItem(COOLDOWN_STORAGE_KEY) || 0);
      const elapsed = Date.now() - lastSent;
      if (lastSent > 0 && elapsed >= 0 && elapsed < SUBMIT_COOLDOWN_MS) {
        const secs = Math.max(1, Math.ceil((SUBMIT_COOLDOWN_MS - elapsed) / 1000));
        setSubmitError(`Easy there. Wait ~${secs}s before sending another note.`);
        return;
      }
    } catch {
      // Ignore storage errors in strict privacy modes
    }

    setSubmitting(true);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12000);

    try {
      const label = kind === 'issue' ? 'Bug / Issue' : 'Suggestion';
      const formData = new FormData();
      formData.append('access_key', WEB3FORMS_ACCESS_KEY);
      formData.append('subject', `[WaitWhat ${label}] ${titleClean}`);
      formData.append('from_name', 'WaitWhat Feedback');
      formData.append('name', name.trim() || 'WaitWhat User');
      formData.append('email', emailClean || 'noreply@waitwhat.sleepdeprived.workers.dev');
      if (emailClean) {
        formData.append('replyto', emailClean);
      }
      formData.append('message', detailsClean);
      formData.append('botcheck', '');
      formData.append('Feedback_Type', label);
      formData.append('Device', platform.deviceLabel);
      formData.append('PWA_Standalone', platform.isStandalone ? 'Yes' : 'No');
      formData.append('Theme_Preference', theme);
      formData.append('Page_URL', `${window.location.origin}${window.location.pathname}`);

      const res = await fetch(WEB3FORMS_ENDPOINT, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: formData,
        signal: controller.signal,
      });

      const data = (await res.json().catch(() => null)) as { success?: boolean; message?: string } | null;
      if (!res.ok || !data?.success) {
        throw new Error(data?.message || `Submission failed (${res.status}). Try again in a moment.`);
      }

      try {
        localStorage.setItem(COOLDOWN_STORAGE_KEY, String(Date.now()));
      } catch {
        // Ignore storage errors
      }

      const wasIssue = kind === 'issue';
      resetForm();
      onOpenChange(false);
      onNotify(
        wasIssue
          ? 'Bug report sent. Thanks for doing free QA.'
          : 'Suggestion sent. Added to the backlog.'
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setSubmitError('Request timed out after 12s. Check your connection and try again.');
      } else {
        setSubmitError(err instanceof Error ? err.message : 'Could not send feedback right now.');
      }
    } finally {
      window.clearTimeout(timer);
      setSubmitting(false);
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) setSubmitError(null);
        onOpenChange(next);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="ww-overlay fixed inset-0 z-[64] bg-black/55 backdrop-blur-[2px]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="ww-sheet fixed inset-x-0 bottom-0 z-[65] flex max-h-[90dvh] flex-col overflow-hidden rounded-t-2xl border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] pb-[env(safe-area-inset-bottom)] sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-full sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:border sm:pb-0"
        >
          <ScrollPanel className="max-h-[90dvh] w-full" viewportClassName="max-h-[90dvh]">
            <div className="space-y-5 p-6 pr-8 sm:p-7 sm:pr-9">
              {/* Header */}
              <div className="flex items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
                <div>
                  <Dialog.Title className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
                    Report an issue or pitch an idea
                  </Dialog.Title>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Spotted a bug or want WaitWhat tracking another tech rabbit hole? Drop it here.
                  </p>
                </div>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    aria-label="Close feedback form"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <X size={18} weight="bold" aria-hidden="true" />
                  </button>
                </Dialog.Close>
              </div>

              <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
                {/* Hidden honeypot for spam bots */}
                <input
                  type="text"
                  name="botcheck"
                  value={botcheck}
                  onChange={(e) => setBotcheck(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  className="hidden"
                />

                {/* Type selector (Radix RadioGroup) */}
                <div className="space-y-2">
                  <span className="block text-xs font-semibold text-[var(--text-primary)]">What is this about?</span>
                  <RadioGroup.Root
                    value={kind}
                    onValueChange={(val) => setKind(val as FeedbackType)}
                    aria-label="Feedback type"
                    className="grid grid-cols-2 gap-2"
                  >
                    {(
                      [
                        { value: 'issue', label: 'Bug / Issue', icon: Bug },
                        { value: 'suggestion', label: 'Suggestion / Topic', icon: Lightbulb },
                      ] as const
                    ).map(({ value, label, icon: Icon }) => {
                      const selected = kind === value;
                      return (
                        <RadioGroup.Item
                          key={value}
                          value={value}
                          className={[
                            'flex h-11 items-center justify-center gap-2 rounded-lg border px-3 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
                            selected
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                          ].join(' ')}
                        >
                          <Icon size={15} weight={selected ? 'fill' : 'regular'} aria-hidden="true" />
                          <span className="truncate">{label}</span>
                        </RadioGroup.Item>
                      );
                    })}
                  </RadioGroup.Root>
                </div>

                {/* Title field */}
                <div className="space-y-1.5">
                  <label htmlFor={titleId} className="block text-xs font-semibold text-[var(--text-primary)]">
                    Short summary <span className="text-[var(--accent)]">*</span>
                  </label>
                  <p id={titleHintId} className="text-[11px] text-[var(--text-muted)]">
                    {kind === 'issue'
                      ? 'Example: Push toggle stuck on iOS Safari PWA'
                      : 'Example: Track local LLM inference benchmarks'}
                  </p>
                  <input
                    id={titleId}
                    type="text"
                    required
                    minLength={4}
                    maxLength={120}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    onBlur={() => setTouched((prev) => ({ ...prev, title: true }))}
                    aria-invalid={titleInvalid}
                    aria-describedby={titleInvalid ? `${titleHintId} ${titleErrorId}` : titleHintId}
                    placeholder={kind === 'issue' ? 'What broke?' : 'What should WaitWhat add or watch?'}
                    className={[
                      'ww-field-input h-10 w-full rounded-lg border bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none transition-colors',
                      titleInvalid ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border-hairline)]',
                    ].join(' ')}
                  />
                  {titleInvalid && (
                    <p id={titleErrorId} className="flex items-center gap-1.5 text-xs text-[var(--accent)]">
                      <WarningCircle size={14} weight="bold" aria-hidden="true" />
                      <span>Please enter at least 4 characters for the summary.</span>
                    </p>
                  )}
                </div>

                {/* Details field */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor={detailsId} className="block text-xs font-semibold text-[var(--text-primary)]">
                      Details <span className="text-[var(--accent)]">*</span>
                    </label>
                    <span className="font-mono text-[10px] text-[var(--text-muted)]">
                      {details.length}/1500
                    </span>
                  </div>
                  <p id={detailsHintId} className="text-[11px] text-[var(--text-muted)]">
                    {kind === 'issue'
                      ? 'Include your browser/device and what you clicked so I can reproduce it.'
                      : 'Share the feature, source, or topic you want WaitWhat to cover.'}
                  </p>
                  <textarea
                    id={detailsId}
                    required
                    minLength={10}
                    maxLength={1500}
                    rows={4}
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    onBlur={() => setTouched((prev) => ({ ...prev, details: true }))}
                    aria-invalid={detailsInvalid}
                    aria-describedby={detailsInvalid ? `${detailsHintId} ${detailsErrorId}` : detailsHintId}
                    placeholder={
                      kind === 'issue'
                        ? 'Steps to reproduce, expected behavior, and what actually happened...'
                        : 'Describe the suggestion or paste a link to a repo/source...'
                    }
                    className={[
                      'ww-field-input w-full resize-y rounded-lg border bg-[var(--bg-canvas)] px-3 py-2.5 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none transition-colors',
                      detailsInvalid ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border-hairline)]',
                    ].join(' ')}
                  />
                  {detailsInvalid && (
                    <p id={detailsErrorId} className="flex items-center gap-1.5 text-xs text-[var(--accent)]">
                      <WarningCircle size={14} weight="bold" aria-hidden="true" />
                      <span>Please write at least 10 characters so I have enough context to act on it.</span>
                    </p>
                  )}
                </div>

                {/* Optional contact info row */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor={nameId} className="block text-xs font-semibold text-[var(--text-primary)]">
                      Name or handle <span className="font-normal text-[var(--text-muted)]">(optional)</span>
                    </label>
                    <input
                      id={nameId}
                      type="text"
                      maxLength={80}
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. @dev or Anonymous"
                      className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none transition-colors"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor={emailId} className="block text-xs font-semibold text-[var(--text-primary)]">
                      Email <span className="font-normal text-[var(--text-muted)]">(optional)</span>
                    </label>
                    <input
                      id={emailId}
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
                      aria-invalid={emailInvalid}
                      aria-describedby={emailInvalid ? `${emailHintId} ${emailErrorId}` : emailHintId}
                      placeholder="you@example.com"
                      className={[
                        'ww-field-input h-10 w-full rounded-lg border bg-[var(--bg-canvas)] px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none transition-colors',
                        emailInvalid ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border-hairline)]',
                      ].join(' ')}
                    />
                    <span id={emailHintId} className="sr-only">
                      Optional email address if you want a follow-up reply.
                    </span>
                    {emailInvalid && (
                      <p id={emailErrorId} className="flex items-center gap-1.5 text-[11px] text-[var(--accent)]">
                        <WarningCircle size={13} weight="bold" aria-hidden="true" />
                        <span>Enter an email like you@example.com or leave it blank.</span>
                      </p>
                    )}
                  </div>
                </div>

                {submitError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] p-3 text-xs text-[var(--text-primary)]"
                  >
                    <WarningCircle size={15} weight="bold" className="mt-0.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                    <span>{submitError}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-4">
                  <span className="font-mono text-[10px] text-[var(--text-muted)]">
                    Device info ({platform.deviceLabel}) attached automatically.
                  </span>
                  <div className="flex items-center gap-2">
                    <Dialog.Close asChild>
                      <button
                        type="button"
                        disabled={submitting}
                        className="h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-50 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </Dialog.Close>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex h-10 items-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] disabled:cursor-wait disabled:opacity-60 cursor-pointer"
                    >
                      <PaperPlaneTilt size={15} weight="bold" aria-hidden="true" />
                      <span>{submitting ? 'Sending...' : kind === 'issue' ? 'Send bug report' : 'Send suggestion'}</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </ScrollPanel>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
