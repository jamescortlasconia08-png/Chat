import { useMemo, useState } from 'react';
import {
  AlertCircle,
  MessageSquare,
  RefreshCw,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  formatJoinDate,
  formatListTimestamp,
  getAvatarTone,
  getInitials,
} from '../lib/formatters.js';
import { DirectoryTableSkeleton } from './LoadingSkeleton.jsx';

export default function AdminDashboard({
  items = [],
  totalUnread = 0,
  loading = false,
  error = null,
  onRetry,
  onOpenChat,
  onOpenCreateUser,
}) {
  const [tableSearch, setTableSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [inspectUser, setInspectUser] = useState(null);

  const activeConversationCount = useMemo(
    () => items.filter((item) => Boolean(item.latestMessage)).length,
    [items]
  );

  const filteredItems = useMemo(() => {
    const query = tableSearch.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === 'unread' && item.unreadCount === 0) return false;
      if (filter === 'new' && item.latestMessage) return false;
      if (!query) return true;
      return (
        item.user.full_name.toLowerCase().includes(query) ||
        item.user.email.toLowerCase().includes(query) ||
        (item.user.username || '').toLowerCase().includes(query)
      );
    });
  }, [items, tableSearch, filter]);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-slate-50/70">
      {/* Top Bar */}
      <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 sm:px-8">
        <div className="min-w-0">
          <h1 className="truncate text-lg font-semibold tracking-tight text-slate-900">
            Admin Dashboard
          </h1>
        </div>
        <button
          type="button"
          onClick={onOpenCreateUser}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 whitespace-nowrap shrink-0"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          <span>Create User</span>
        </button>
      </header>

      {/* Main Content */}
      <main className="chat-scroll min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-8 sm:py-8">
        <div className="mx-auto max-w-5xl space-y-6">
          {/* Concise Metrics Row */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-3" aria-label="Workspace summary">
            <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
              <p className="text-xs font-medium text-slate-500">Registered users</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                {loading ? '—' : items.length}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
              <p className="text-xs font-medium text-slate-500">Active conversations</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                {loading ? '—' : activeConversationCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
              <p className="text-xs font-medium text-slate-500">Unread messages</p>
              <p
                className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${
                  totalUnread > 0 ? 'text-indigo-600' : 'text-slate-900'
                }`}
              >
                {loading ? '—' : totalUnread}
              </p>
            </div>
          </section>

          {/* Directory Card */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            {/* Toolbar */}
            <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                {[
                  { id: 'all', label: 'All users' },
                  { id: 'unread', label: 'Unread' },
                  { id: 'new', label: 'No messages' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      filter === tab.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                  placeholder="Filter by name or email..."
                  aria-label="Filter users directory"
                  className="block w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                />
                {tableSearch ? (
                  <button
                    type="button"
                    onClick={() => setTableSearch('')}
                    aria-label="Clear filter"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            </div>

            {/* Table Body */}
            {loading ? (
              <DirectoryTableSkeleton rows={5} />
            ) : error ? (
              <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                <AlertCircle className="h-6 w-6 text-red-500" aria-hidden="true" />
                <p className="mt-2.5 text-sm font-semibold text-slate-900">
                  Unable to load registered users
                </p>
                <p className="mt-1 max-w-sm text-sm text-slate-500">{error}</p>
                {onRetry ? (
                  <button
                    type="button"
                    onClick={onRetry}
                    className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Retry
                  </button>
                ) : null}
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                  <Users className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="text-sm font-semibold text-slate-900">
                  {items.length === 0 ? 'No users registered yet' : 'No users match this view'}
                </p>
                <p className="mt-1 max-w-sm text-sm text-slate-500">
                  {items.length === 0
                    ? 'Create your first user account to open a private conversation.'
                    : 'Adjust your search query or switch the filter tab above.'}
                </p>
                {items.length === 0 ? (
                  <button
                    type="button"
                    onClick={onOpenCreateUser}
                    className="mt-5 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
                  >
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                    Create first user
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="px-5 py-3">User</th>
                      <th className="px-5 py-3">Latest message</th>
                      <th className="hidden px-5 py-3 md:table-cell">Joined</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredItems.map((item) => {
                      const { user, latestMessage, unreadCount } = item;
                      return (
                        <tr
                          key={user.id}
                          className="transition-colors hover:bg-slate-50/80"
                        >
                          <td className="px-5 py-3.5">
                            <button
                              type="button"
                              onClick={() => setInspectUser(item)}
                              className="flex items-center gap-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600"
                            >
                              <div
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${getAvatarTone(
                                  user.id || user.email
                                )}`}
                              >
                                {getInitials(user.full_name, user.email?.[0]?.toUpperCase() || '?')}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-slate-900">
                                  {user.full_name}
                                </p>
                                <p className="truncate text-xs text-slate-500">
                                  {user.email}
                                  {user.username ? ` · @${user.username}` : ''}
                                </p>
                              </div>
                            </button>
                          </td>

                          <td className="max-w-xs px-5 py-3.5">
                            {latestMessage ? (
                              <div className="space-y-0.5">
                                <p className="truncate text-sm text-slate-700">
                                  {latestMessage.content}
                                </p>
                                <p className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums text-slate-400">
                                  <span>{formatListTimestamp(latestMessage.created_at)}</span>
                                  {unreadCount > 0 ? (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="font-semibold text-indigo-600">
                                        {unreadCount} unread
                                      </span>
                                    </>
                                  ) : null}
                                </p>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">No messages yet</span>
                            )}
                          </td>

                          <td className="hidden whitespace-nowrap px-5 py-3.5 font-mono text-xs tabular-nums text-slate-500 md:table-cell">
                            {formatJoinDate(user.created_at)}
                          </td>

                          <td className="whitespace-nowrap px-5 py-3.5 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setInspectUser(item)}
                                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                              >
                                Details
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenChat(user)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                              >
                                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Chat</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </main>

      {/* User Details Modal */}
      {inspectUser ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="user-details-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInspectUser(null);
          }}
        >
          <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h2 id="user-details-modal-title" className="text-sm font-semibold text-slate-900">
                Account details
              </h2>
              <button
                type="button"
                onClick={() => setInspectUser(null)}
                aria-label="Close user details"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-5 px-6 py-5">
              <div className="flex items-center gap-3.5">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${getAvatarTone(
                    inspectUser.user.id || inspectUser.user.email
                  )}`}
                >
                  {getInitials(
                    inspectUser.user.full_name,
                    inspectUser.user.email?.[0]?.toUpperCase() || '?'
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold text-slate-900">
                    {inspectUser.user.full_name}
                  </p>
                  <p className="truncate text-xs text-slate-500">Standard user</p>
                </div>
              </div>

              <dl className="divide-y divide-slate-100 text-sm">
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-slate-500">Email</dt>
                  <dd className="truncate font-medium text-slate-900">{inspectUser.user.email}</dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-slate-500">Username</dt>
                  <dd className="font-medium text-slate-900">
                    {inspectUser.user.username ? `@${inspectUser.user.username}` : 'Not set'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-slate-500">Joined</dt>
                  <dd className="font-mono text-xs tabular-nums text-slate-700">
                    {formatJoinDate(inspectUser.user.created_at)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-slate-500">Unread</dt>
                  <dd className="font-mono text-xs font-semibold tabular-nums text-slate-900">
                    {inspectUser.unreadCount}
                  </dd>
                </div>
              </dl>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setInspectUser(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = inspectUser.user;
                    setInspectUser(null);
                    onOpenChat(target);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  <MessageSquare className="h-4 w-4" aria-hidden="true" />
                  Open Chat
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
