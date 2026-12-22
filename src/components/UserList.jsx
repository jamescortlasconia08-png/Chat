import { AlertCircle, RefreshCw, Users } from 'lucide-react';
import { UserListSkeleton } from './LoadingSkeleton.jsx';
import UserListItem from './UserListItem.jsx';

export default function UserList({
  items = [],
  currentUserId,
  selectedUserId,
  loading = false,
  error = null,
  searchQuery = '',
  onSelectUser,
  onRetry,
}) {
  if (loading) {
    return <UserListSkeleton rows={6} />;
  }

  if (error) {
    return (
      <div className="flex flex-col items-center px-4 py-8 text-center">
        <AlertCircle className="h-5 w-5 text-red-500" aria-hidden="true" />
        <p className="mt-2 text-sm font-medium text-slate-800">Failed to load users</p>
        <p className="mt-1 text-xs text-slate-500">{error}</p>
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        ) : null}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center px-4 py-10 text-center">
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
          <Users className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="text-sm font-medium text-slate-700">
          {searchQuery ? 'No matching users' : 'No users yet'}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {searchQuery
            ? 'Try searching by a different name or email.'
            : 'Create your first user account to start messaging.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-0.5 px-2 py-2" role="list" aria-label="Registered users">
      {items.map((item) => (
        <div key={item.user.id} role="listitem">
          <UserListItem
            user={item.user}
            latestMessage={item.latestMessage}
            unreadCount={item.unreadCount}
            currentUserId={currentUserId}
            active={selectedUserId === item.user.id}
            onSelect={onSelectUser}
          />
        </div>
      ))}
    </div>
  );
}
