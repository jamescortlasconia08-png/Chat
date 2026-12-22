import { useState } from 'react';
import { AlertCircle, RefreshCw, Shield } from 'lucide-react';
import ChatWindow from '../components/ChatWindow.jsx';
import { FullPageLoader } from '../components/LoadingSkeleton.jsx';
import UserSidebar from '../components/UserSidebar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useChatMessages } from '../hooks/useChatMessages.js';
import { useUserConversation } from '../hooks/useUserConversation.js';

export default function UserChatPage() {
  const { profile, signOut } = useAuth();
  const [mobileShowSidebar, setMobileShowSidebar] = useState(false);

  const userConv = useUserConversation(profile?.id);

  const chat = useChatMessages({
    conversationId: userConv.conversation?.id || null,
    currentUserId: profile?.id,
    recipientId: userConv.adminProfile?.id || null,
    onMessagesRead: userConv.markReadLocally,
  });

  if (userConv.loading) {
    return <FullPageLoader label="Opening your private chat..." />;
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-slate-50">
      {/* Left Sidebar: Always visible on desktop, toggled via Back button on mobile */}
      <div
        className={`${
          mobileShowSidebar ? 'flex w-full' : 'hidden lg:flex'
        } h-full lg:w-80 lg:shrink-0`}
      >
        <UserSidebar
          adminProfile={userConv.adminProfile}
          latestMessage={userConv.latestMessage}
          unreadCount={userConv.unreadCount}
          currentUserId={profile?.id}
          loading={userConv.loading}
          selected={!mobileShowSidebar}
          onSelectAdmin={() => setMobileShowSidebar(false)}
        />
      </div>

      {/* Main Chat Panel */}
      <div
        className={`${
          mobileShowSidebar ? 'hidden lg:flex' : 'flex'
        } h-full min-w-0 flex-1 overflow-hidden`}
      >
        {userConv.error ? (
          <div className="flex flex-1 flex-col items-center justify-center bg-slate-50 px-6 py-12 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="text-base font-semibold text-slate-900">
              Could not load your conversation
            </h1>
            <p className="mt-1.5 max-w-sm text-sm text-slate-500">{userConv.error}</p>
            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={userConv.reload}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Retry
              </button>
              <button
                type="button"
                onClick={signOut}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Log out
              </button>
            </div>
          </div>
        ) : !userConv.conversation || !userConv.adminProfile ? (
          <div className="flex flex-1 flex-col items-center justify-center bg-slate-50 px-6 py-12 text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
              <Shield className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="text-base font-semibold text-slate-900">
              Waiting for administrator setup
            </h1>
            <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-slate-500">
              Your private conversation with the administrator has not been opened yet. This screen
              will update automatically as soon as it is ready.
            </p>
            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={userConv.reload}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Refresh
              </button>
              <button
                type="button"
                onClick={signOut}
                className="rounded-lg px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
              >
                Log out
              </button>
            </div>
          </div>
        ) : (
          <ChatWindow
            recipient={userConv.adminProfile}
            currentUserId={profile?.id}
            messages={chat.messages}
            loading={chat.loading}
            error={chat.error}
            sending={chat.sending}
            onSendMessage={chat.sendMessage}
            onRetry={chat.reload}
            showBackButton
            onBack={() => setMobileShowSidebar(true)}
            allowDetailsPanel={false}
          />
        )}
      </div>
    </div>
  );
}
