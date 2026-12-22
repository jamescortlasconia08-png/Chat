import { LayoutGrid, MessageSquare, Search, UserPlus, X } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import ProfileMenu from './ProfileMenu.jsx';
import UserList from './UserList.jsx';

export default function AdminSidebar({
  items = [],
  currentUserId,
  selectedUserId,
  searchQuery,
  onSearchChange,
  loading,
  error,
  onRetry,
  onSelectUser,
  onOpenCreateUser,
  totalUnread = 0,
}) {
  const location = useLocation();
  const isOverviewActive = location.pathname === '/admin';
  const isChatActive = location.pathname.startsWith('/admin/chat');

  return (
    <aside className="flex h-full w-full flex-col border-r border-slate-200 bg-white lg:w-80 lg:shrink-0">
      {/* Brand Header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-4">
        <Link
          to="/admin"
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
            R
          </span>
          <span className="text-base font-bold tracking-tight text-slate-900">Relay</span>
        </Link>

        <button
          type="button"
          onClick={onOpenCreateUser}
          title="Create new user"
          aria-label="Create new user"
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 whitespace-nowrap shrink-0"
        >
          <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>New user</span>
        </button>
      </div>

      {/* Navigation */}
      <nav className="grid grid-cols-2 gap-1 border-b border-slate-100 p-2" aria-label="Admin navigation">
        <Link
          to="/admin"
          className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            isOverviewActive
              ? 'bg-slate-100 text-slate-900'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Dashboard</span>
        </Link>

        <Link
          to={selectedUserId ? `/admin/chat/${selectedUserId}` : items[0] ? `/admin/chat/${items[0].user.id}` : '/admin'}
          className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            isChatActive
              ? 'bg-slate-100 text-slate-900'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Chats</span>
          {totalUnread > 0 ? (
            <span className="font-mono text-[11px] font-semibold tabular-nums text-indigo-600">
              {totalUnread > 99 ? '99+' : totalUnread}
            </span>
          ) : null}
        </Link>
      </nav>

      {/* Search Users */}
      <div className="border-b border-slate-100 px-3 py-2.5">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search users..."
            aria-label="Search users by name or email"
            className="block w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Scrollable User Conversations */}
      <div className="chat-scroll min-h-0 flex-1 overflow-y-auto">
        <UserList
          items={items}
          currentUserId={currentUserId}
          selectedUserId={selectedUserId}
          loading={loading}
          error={error}
          searchQuery={searchQuery}
          onSelectUser={onSelectUser}
          onRetry={onRetry}
        />
      </div>

      {/* Profile & Logout */}
      <div className="shrink-0 border-t border-slate-200 p-2.5">
        <ProfileMenu />
      </div>
    </aside>
  );
}
