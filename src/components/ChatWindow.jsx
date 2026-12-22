import { useState } from 'react';
import { Calendar, Mail, Shield, User, X } from 'lucide-react';
import { formatJoinDate, getAvatarTone, getInitials } from '../lib/formatters.js';
import ChatHeader from './ChatHeader.jsx';
import MessageInput from './MessageInput.jsx';
import MessageList from './MessageList.jsx';

export default function ChatWindow({
  recipient,
  currentUserId,
  messages = [],
  loading = false,
  error = null,
  sending = false,
  onSendMessage,
  onRetry,
  showBackButton = false,
  onBack,
  allowDetailsPanel = false,
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);

  if (!recipient) return null;

  const initials = getInitials(recipient.full_name, recipient.email?.[0]?.toUpperCase() || '?');
  const avatarTone = getAvatarTone(recipient.id || recipient.email);

  return (
    <div className="flex h-full min-h-0 flex-1 overflow-hidden bg-white">
      <div className="flex min-w-0 flex-1 flex-col">
        <ChatHeader
          recipient={recipient}
          showBackButton={showBackButton}
          onBack={onBack}
          onToggleDetails={allowDetailsPanel ? () => setDetailsOpen((prev) => !prev) : undefined}
          detailsOpen={detailsOpen}
        />

        <MessageList
          messages={messages}
          currentUserId={currentUserId}
          recipientName={recipient.full_name}
          loading={loading}
          error={error}
          onRetry={onRetry}
        />

        <MessageInput
          onSend={onSendMessage}
          disabled={loading || Boolean(error) || sending}
          placeholder={`Message ${recipient.full_name}...`}
        />
      </div>

      {allowDetailsPanel && detailsOpen ? (
        <>
          <div
            className="fixed inset-0 z-30 bg-slate-900/30 xl:hidden"
            onClick={() => setDetailsOpen(false)}
            aria-hidden="true"
          />
          <aside
            className="fixed inset-y-0 right-0 z-40 flex w-72 max-w-[85vw] shrink-0 flex-col border-l border-slate-200 bg-white shadow-xl xl:static xl:z-auto xl:shadow-none"
            aria-label="User details"
          >
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
              <h3 className="text-sm font-semibold text-slate-900">User details</h3>
              <button
                type="button"
                onClick={() => setDetailsOpen(false)}
                aria-label="Close user details"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-6 overflow-y-auto p-5">
              <div className="flex flex-col items-center text-center">
                <div
                  className={`flex h-16 w-16 items-center justify-center rounded-full text-lg font-semibold ${avatarTone}`}
                >
                  {initials}
                </div>
                <p className="mt-3 text-base font-semibold text-slate-900">{recipient.full_name}</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {recipient.username ? `@${recipient.username}` : 'No username set'}
                </p>
              </div>

              <div className="h-px bg-slate-100" />

              <dl className="space-y-4 text-sm">
                <div className="flex items-start gap-3">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <div className="min-w-0">
                    <dt className="text-xs text-slate-400">Email</dt>
                    <dd className="break-all font-medium text-slate-700">{recipient.email}</dd>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  {recipient.role === 'admin' ? (
                    <Shield className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" aria-hidden="true" />
                  ) : (
                    <User className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  )}
                  <div>
                    <dt className="text-xs text-slate-400">Role</dt>
                    <dd className="font-medium text-slate-700">
                      {recipient.role === 'admin' ? 'Administrator' : 'Standard user'}
                    </dd>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <div>
                    <dt className="text-xs text-slate-400">Joined</dt>
                    <dd className="font-mono text-xs font-medium tabular-nums text-slate-700">
                      {formatJoinDate(recipient.created_at)}
                    </dd>
                  </div>
                </div>
              </dl>
            </div>
          </aside>
        </>
      ) : null}
    </div>
  );
}
