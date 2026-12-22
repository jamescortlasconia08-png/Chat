import { useEffect, useRef, useState } from 'react';
import { SendHorizontal } from 'lucide-react';
import { toast } from 'sonner';

const MAX_LENGTH = 5000;

export default function MessageInput({ onSend, disabled = false, placeholder = 'Write a message...' }) {
  const [value, setValue] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const textareaRef = useRef(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(el.scrollHeight, 144);
    el.style.height = `${Math.max(nextHeight, 44)}px`;
  }, [value]);

  const submitMessage = async () => {
    const trimmed = value.trim();
    if (!trimmed || disabled || submitting) return;

    if (trimmed.length > MAX_LENGTH) {
      toast.error(`Messages must be ${MAX_LENGTH} characters or fewer.`);
      return;
    }

    setSubmitting(true);
    setValue('');
    try {
      const result = await onSend(trimmed);
      if (result && result.ok === false) {
        setValue(trimmed);
        toast.error(result.error || 'Message could not be sent.');
      }
    } catch (err) {
      setValue(trimmed);
      toast.error(err?.message || 'Message could not be sent.');
    } finally {
      setSubmitting(false);
      textareaRef.current?.focus();
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submitMessage();
    }
  };

  const canSend = value.trim().length > 0 && !disabled && !submitting;

  return (
    <div className="border-t border-slate-200 bg-white px-4 py-3 sm:px-6">
      <div className="mx-auto flex max-w-3xl items-end gap-2.5">
        <div className="relative flex-1">
          <textarea
            ref={textareaRef}
            rows={1}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            placeholder={placeholder}
            maxLength={MAX_LENGTH}
            aria-label="Message input"
            className="block max-h-36 min-h-[44px] w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 transition-colors focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15 disabled:cursor-not-allowed disabled:opacity-60"
          />
        </div>
        <button
          type="button"
          onClick={submitMessage}
          disabled={!canSend}
          aria-label="Send message"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white transition-colors hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
        >
          <SendHorizontal className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="mx-auto mt-1.5 flex max-w-3xl items-center justify-between px-1 text-[11px] text-slate-400">
        <span>Enter to send · Shift + Enter for a new line</span>
        {value.length > MAX_LENGTH - 500 ? (
          <span className="font-mono tabular-nums text-amber-600">
            {value.length}/{MAX_LENGTH}
          </span>
        ) : null}
      </div>
    </div>
  );
}
