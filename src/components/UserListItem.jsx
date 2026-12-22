import { formatListTimestamp, getAvatarTone, getInitials } from '../lib/formatters.js';

export default function UserListItem({
  user,
  latestMessage,
  unreadCount = 0,
  currentUserId,
  active = false,
  onSelect,
}) {
  const initials = getInitials(user.full_name, user.email?.[0]?.toUpperCase() || '?');
  const avatarTone = getAvatarTone(user.id || user.email);
  const timestamp = latestMessage?.created_at ? formatListTimestamp(latestMessage.created_at) : '';

  const previewText = latestMessage
    ? `${latestMessage.sender_id === currentUserId ? 'You: ' : ''}${latestMessage.content}`
    : user.email;

  return (
    <button
      type="button"
      onClick={() => onSelect(user)}
      aria-current={active ? 'true' : undefined}
      className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 ${
        active
          ? 'bg-indigo-50 text-slate-900'
          : 'text-slate-700 hover:bg-slate-100/90'
      }`}
    >
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${avatarTone}`}
      >
        {initials}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`truncate text-sm ${
              unreadCount > 0 || active ? 'font-semibold text-slate-900' : 'font-medium text-slate-900'
            }`}
          >
            {user.full_name}
          </span>
          {timestamp ? (
            <span
              className={`shrink-0 font-mono text-[11px] tabular-nums ${
                unreadCount > 0 ? 'font-medium text-indigo-600' : 'text-slate-400'
              }`}
            >
              {timestamp}
            </span>
          ) : null}
        </div>

        <div className="mt-0.5 flex items-center justify-between gap-2">
          <p
            className={`truncate text-xs ${
              unreadCount > 0 ? 'font-medium text-slate-700' : 'text-slate-500'
            }`}
          >
            {previewText}
          </p>
          {unreadCount > 0 ? (
            <span
              aria-label={`${unreadCount} unread messages`}
              className="inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-indigo-600 px-1.5 font-mono text-[11px] font-semibold tabular-nums text-white"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          ) : null}
        </div>
      </div>
    </button>
  );
}
