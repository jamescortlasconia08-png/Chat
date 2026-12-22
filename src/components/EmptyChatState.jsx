import { MessageSquare, Lock, UserPlus } from 'lucide-react';

export default function EmptyChatState({
  variant = 'conversation',
  recipientName = '',
  title,
  description,
  actionLabel,
  onAction,
}) {
  const isNoSelection = variant === 'no-selection';
  const Icon = isNoSelection ? MessageSquare : Lock;

  const resolvedTitle =
    title ||
    (isNoSelection
      ? 'Select a conversation'
      : recipientName
        ? `Start chatting with ${recipientName}`
        : 'No messages yet');

  const resolvedDescription =
    description ||
    (isNoSelection
      ? 'Choose any registered user from the sidebar to review history or send a private message.'
      : 'Messages sent here are private between you and this recipient and sync in real time.');

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="text-base font-semibold tracking-tight text-slate-900">
        {resolvedTitle}
      </h3>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-slate-500">
        {resolvedDescription}
      </p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 whitespace-nowrap shrink-0"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}
