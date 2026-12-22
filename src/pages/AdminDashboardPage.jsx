import { useState } from 'react';
import { LogOut, MessageSquare, Users } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { toast } from 'sonner';
import AdminDashboard from '../components/AdminDashboard.jsx';
import AdminSidebar from '../components/AdminSidebar.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function AdminDashboardPage() {
  const { profile, signOut } = useAuth();
  const {
    directoryItems,
    totalUnread,
    loading,
    error,
    reload,
    openCreateUserModal,
    openChatWithUser,
  } = useOutletContext();

  const [mobileView, setMobileView] = useState('dashboard');
  const [mobileSearch, setMobileSearch] = useState('');

  const filteredMobileItems = mobileSearch.trim()
    ? directoryItems.filter(
        (item) =>
          item.user.full_name.toLowerCase().includes(mobileSearch.trim().toLowerCase()) ||
          item.user.email.toLowerCase().includes(mobileSearch.trim().toLowerCase())
      )
    : directoryItems;

  const handleMobileLogout = async () => {
    try {
      await signOut();
      toast.success('Signed out successfully.');
    } catch (err) {
      toast.error(err?.message || 'Unable to sign out.');
    }
  };

  return (
    <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
      {/* Mobile View Switcher */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2 lg:hidden">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setMobileView('dashboard')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              mobileView === 'dashboard'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600'
            }`}
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Directory</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileView('chats')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              mobileView === 'chats' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Chats</span>
            {totalUnread > 0 ? (
              <span className="font-mono text-[11px] font-semibold text-indigo-600">
                {totalUnread}
              </span>
            ) : null}
          </button>
        </div>

        <button
          type="button"
          onClick={handleMobileLogout}
          aria-label="Log out"
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Log out</span>
        </button>
      </div>

      {/* Mobile Chats Drawer View */}
      {mobileView === 'chats' ? (
        <div className="flex min-h-0 flex-1 lg:hidden">
          <AdminSidebar
            items={filteredMobileItems}
            currentUserId={profile?.id}
            selectedUserId={null}
            searchQuery={mobileSearch}
            onSearchChange={setMobileSearch}
            loading={loading}
            error={error}
            onRetry={reload}
            onSelectUser={openChatWithUser}
            onOpenCreateUser={openCreateUserModal}
            totalUnread={totalUnread}
          />
        </div>
      ) : null}

      {/* Dashboard View (Always visible on desktop, toggled on mobile) */}
      <div
        className={`${
          mobileView === 'chats' ? 'hidden lg:flex' : 'flex'
        } min-h-0 flex-1 overflow-hidden`}
      >
        <AdminDashboard
          items={directoryItems}
          totalUnread={totalUnread}
          loading={loading}
          error={error}
          onRetry={reload}
          onOpenChat={openChatWithUser}
          onOpenCreateUser={openCreateUserModal}
        />
      </div>
    </div>
  );
}
