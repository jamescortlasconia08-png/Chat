import { ArrowLeft, Info, Lock } from 'lucide-react';
import { getAvatarTone, getInitials } from '../lib/formatters.js';

export default function ChatHeader({
  recipient,
  showBackButton = false,
  onBack,
  onToggleDetails,
  detailsOpen = false,
}) {
  if (!recipient) return null;

  const initials = getInitials(recipient.full_name, recipient.email?.[0]?.toUpperCase() || '?');
  const avatarTone = getAvatarTone(recipient.id || recipient.email);
  const roleLabel = recipient.role === 'admin' ? 'Administrator' : 'Member';

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        {showBackButton ? (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to conversations"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 lg:hidden"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
        ) : null}

        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${avatarTone}`}
        >
          {initials}
        </div>

        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold text-slate-900">{recipient.full_name}</h2>
          <p className="flex items-center gap-1.5 truncate text-xs text-slate-500">
            <span>{roleLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{recipient.username ? `@${recipient.username}` : recipient.email}</span>
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <div className="hidden items-center gap-1.5 text-xs text-slate-400 sm:flex">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Private chat</span>
        </div>

        {onToggleDetails ? (
          <button
            type="button"
            onClick={onToggleDetails}
            aria-label="View user details"
            aria-pressed={detailsOpen}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 ${
              detailsOpen
                ? 'bg-indigo-50 text-indigo-600'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Info className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </header>
  );
}
