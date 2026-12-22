import { Check, CheckCheck, Clock } from 'lucide-react';
import { formatMessageTime } from '../lib/formatters.js';

export default function MessageBubble({ message, isOwn }) {
  const timeLabel = formatMessageTime(message.created_at);

  return (
    <div className={`flex w-full ${isOwn ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[82%] sm:max-w-[70%] md:max-w-[64%]`}>
        <div
          className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words ${
            isOwn
              ? 'rounded-br-sm bg-indigo-600 text-white'
              : 'rounded-bl-sm border border-slate-200 bg-white text-slate-900'
          } ${message.optimistic ? 'opacity-80' : 'opacity-100'} transition-opacity duration-150`}
        >
          {message.content}
        </div>
        <div
          className={`mt-1 flex items-center gap-1 px-1 text-[11px] tabular-nums text-slate-400 ${
            isOwn ? 'justify-end' : 'justify-start'
          }`}
        >
          <span className="font-mono">{timeLabel}</span>
          {isOwn ? (
            message.optimistic ? (
              <Clock className="h-3 w-3 text-slate-400" aria-label="Sending" />
            ) : message.is_read ? (
              <CheckCheck className="h-3.5 w-3.5 text-indigo-500" aria-label="Read" />
            ) : (
              <Check className="h-3.5 w-3.5 text-slate-400" aria-label="Sent" />
            )
          ) : null}
        </div>
      </div>
    </div>
  );
}
