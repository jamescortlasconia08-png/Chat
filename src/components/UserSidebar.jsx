import { Shield } from 'lucide-react';
import { formatListTimestamp, getAvatarTone, getInitials } from '../lib/formatters.js';
import { UserListSkeleton } from './LoadingSkeleton.jsx';
import ProfileMenu from './ProfileMenu.jsx';

export default function UserSidebar({
  adminProfile,
  latestMessage,
  unreadCount = 0,
  currentUserId,
  loading = false,
  selected = false,
  onSelectAdmin,
}) {
  const timestamp = latestMessage?.created_at ? formatListTimestamp(latestMessage.created_at) : '';
  const previewText = latestMessage
    ? `${latestMessage.sender_id === currentUserId ? 'You: ' : ''}${latestMessage.content}`
    : 'Private conversation with your administrator';

  return (
    <aside className="flex h-full w-full flex-col border-r border-slate-200 bg-white lg:w-80 lg:shrink-0">
      {/* Brand Header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-4">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
            R
          </span>
          <span className="text-base font-bold tracking-tight text-slate-900">Relay</span>
        </div>
        <span className="text-xs text-slate-400">Direct chat</span>
      </div>

      {/* Single Admin Conversation */}
      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-3">
        <p className="px-3 pb-2 text-xs font-medium text-slate-400">Administrator</p>

        {loading ? (
          <UserListSkeleton rows={1} />
        ) : adminProfile ? (
          <button
            type="button"
            onClick={onSelectAdmin}
            aria-current={selected ? 'true' : undefined}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 ${
              selected ? 'bg-indigo-50 text-slate-900' : 'hover:bg-slate-100'
            }`}
          >
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${getAvatarTone(
                adminProfile.id || adminProfile.email
              )}`}
            >
              {getInitials(adminProfile.full_name, 'AD')}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-semibold text-slate-900">
                  {adminProfile.full_name}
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
        ) : (
          <div className="mx-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-5 text-center">
            <Shield className="mx-auto h-5 w-5 text-slate-400" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-slate-700">No conversation assigned</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Your private chat will appear here as soon as an administrator connects your account.
            </p>
          </div>
        )}
      </div>

      {/* Profile & Logout */}
      <div className="shrink-0 border-t border-slate-200 p-2.5">
        <ProfileMenu />
      </div>
    </aside>
  );
}
