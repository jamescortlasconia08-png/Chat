import { useMemo, useState } from 'react';
import { Outlet, useMatch, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import AdminSidebar from '../components/AdminSidebar.jsx';
import CreateUserModal from '../components/CreateUserModal.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useAdminConversations } from '../hooks/useAdminConversations.js';

export default function AdminLayout() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const chatMatch = useMatch('/admin/chat/:userId');
  const selectedUserId = chatMatch?.params?.userId || null;

  const [searchQuery, setSearchQuery] = useState('');
  const [createModalOpen, setCreateModalOpen] = useState(false);

  const directory = useAdminConversations(profile?.id);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return directory.directoryItems;
    return directory.directoryItems.filter(
      (item) =>
        item.user.full_name.toLowerCase().includes(q) ||
        item.user.email.toLowerCase().includes(q) ||
        (item.user.username || '').toLowerCase().includes(q)
    );
  }, [directory.directoryItems, searchQuery]);

  const handleSelectUser = async (targetUser) => {
    if (!targetUser?.id) return;
    try {
      await directory.ensureConversation(targetUser.id);
      navigate(`/admin/chat/${targetUser.id}`);
    } catch (err) {
      toast.error(err?.message || 'Unable to open private conversation.');
    }
  };

  const handleUserCreated = (newUser, newConversation) => {
    directory.registerCreatedUser(newUser, newConversation);
    if (newUser?.id) {
      navigate(`/admin/chat/${newUser.id}`);
    }
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-slate-50">
      {/* Sidebar: always visible on desktop; mobile uses view switcher in AdminDashboardPage */}
      <div className="hidden h-full lg:flex lg:w-80 lg:shrink-0">
        <AdminSidebar
          items={filteredItems}
          currentUserId={profile?.id}
          selectedUserId={selectedUserId}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          loading={directory.loading}
          error={directory.error}
          onRetry={directory.reload}
          onSelectUser={handleSelectUser}
          onOpenCreateUser={() => setCreateModalOpen(true)}
          totalUnread={directory.totalUnread}
        />
      </div>

      {/* Main Content */}
      <div className="flex h-full min-w-0 flex-1 overflow-hidden">
        <Outlet
          context={{
            ...directory,
            openCreateUserModal: () => setCreateModalOpen(true),
            openChatWithUser: handleSelectUser,
          }}
        />
      </div>

      <CreateUserModal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onUserCreated={handleUserCreated}
      />
    </div>
  );
}
