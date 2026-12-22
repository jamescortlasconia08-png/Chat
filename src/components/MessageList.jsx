import { useEffect, useRef } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { formatDateDivider, isSameCalendarDay } from '../lib/formatters.js';
import EmptyChatState from './EmptyChatState.jsx';
import { MessageListSkeleton } from './LoadingSkeleton.jsx';
import MessageBubble from './MessageBubble.jsx';

export default function MessageList({
  messages = [],
  currentUserId,
  recipientName,
  loading = false,
  error = null,
  onRetry,
}) {
  const bottomRef = useRef(null);
  const previousCountRef = useRef(0);

  useEffect(() => {
    if (messages.length === 0) {
      previousCountRef.current = 0;
      return;
    }

    const isInitialRender = previousCountRef.current === 0;
    bottomRef.current?.scrollIntoView({
      behavior: isInitialRender ? 'auto' : 'smooth',
      block: 'end',
    });
    previousCountRef.current = messages.length;
  }, [messages.length]);

  if (loading) {
    return (
      <div className="chat-scroll flex-1 overflow-y-auto bg-slate-50/70">
        <MessageListSkeleton />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center bg-slate-50/70 px-6 py-12 text-center">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-red-600">
          <AlertCircle className="h-5 w-5" aria-hidden="true" />
        </div>
        <h3 className="text-sm font-semibold text-slate-900">Could not load messages</h3>
        <p className="mt-1 max-w-sm text-sm text-slate-500">{error}</p>
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Try again
          </button>
        ) : null}
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="flex flex-1 flex-col bg-slate-50/70">
        <EmptyChatState variant="conversation" recipientName={recipientName} />
      </div>
    );
  }

  return (
    <div
      className="chat-scroll flex-1 overflow-y-auto bg-slate-50/70 px-4 py-5 sm:px-6"
      role="log"
      aria-live="polite"
      aria-label="Conversation messages"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3">
        {messages.map((message, index) => {
          const previousMessage = index > 0 ? messages[index - 1] : null;
          const showDateDivider =
            !previousMessage || !isSameCalendarDay(previousMessage.created_at, message.created_at);

          return (
            <div key={message.id} className="space-y-3">
              {showDateDivider ? (
                <div className="my-2 flex items-center gap-3">
                  <div className="h-px flex-1 bg-slate-200/80" />
                  <span className="font-mono text-[11px] font-medium text-slate-400">
                    {formatDateDivider(message.created_at)}
                  </span>
                  <div className="h-px flex-1 bg-slate-200/80" />
                </div>
              ) : null}
              <MessageBubble message={message} isOwn={message.sender_id === currentUserId} />
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
