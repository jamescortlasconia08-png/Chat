import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import ChatWindow from '../components/ChatWindow.jsx';
import EmptyChatState from '../components/EmptyChatState.jsx';
import { FullPageLoader } from '../components/LoadingSkeleton.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useChatMessages } from '../hooks/useChatMessages.js';

export default function AdminChatPage() {
  const { userId } = useParams();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const {
    directoryItems,
    conversationsByUserId,
    loading: directoryLoading,
    ensureConversation,
    markConversationReadLocally,
    openCreateUserModal,
  } = useOutletContext();

  const [convInitializing, setConvInitializing] = useState(false);
  const [convError, setConvError] = useState(null);

  const selectedItem = useMemo(
    () => directoryItems.find((item) => item.user.id === userId) || null,
    [directoryItems, userId]
  );

  const selectedUser = selectedItem?.user || null;
  const conversation = selectedUser ? conversationsByUserId[selectedUser.id] || null : null;

  useEffect(() => {
    if (!selectedUser?.id || conversation?.id) {
      setConvError(null);
      return undefined;
    }

    let cancelled = false;
    setConvInitializing(true);
    setConvError(null);

    ensureConversation(selectedUser.id)
      .catch((err) => {
        if (!cancelled) {
          const message = err?.message || 'Unable to start a conversation with this user.';
          setConvError(message);
          toast.error(message);
        }
      })
      .finally(() => {
        if (!cancelled) setConvInitializing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedUser?.id, conversation?.id, ensureConversation]);

  const chat = useChatMessages({
    conversationId: conversation?.id || null,
    currentUserId: profile?.id,
    recipientId: selectedUser?.id || null,
    onMessagesRead: markConversationReadLocally,
  });

  if (directoryLoading && !selectedUser) {
    return (
      <div className="flex flex-1 items-center justify-center bg-slate-50">
        <FullPageLoader label="Loading conversation..." />
      </div>
    );
  }

  if (!selectedUser) {
    return (
      <div className="flex flex-1 flex-col bg-slate-50/70">
        <EmptyChatState
          variant="no-selection"
          title="User not found"
          description="Select a registered user from the sidebar, or create a new user account to start messaging."
          actionLabel="Create User"
          onAction={openCreateUserModal}
        />
      </div>
    );
  }

  return (
    <ChatWindow
      recipient={selectedUser}
      currentUserId={profile?.id}
      messages={chat.messages}
      loading={convInitializing || chat.loading}
      error={convError || chat.error}
      sending={chat.sending}
      onSendMessage={chat.sendMessage}
      onRetry={chat.reload}
      showBackButton
      onBack={() => navigate('/admin')}
      allowDetailsPanel
    />
  );
}
