import { useEffect, useRef, useState } from 'react';
import { LogOut, MoreVertical, Shield, User } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext.jsx';
import { getAvatarTone, getInitials } from '../lib/formatters.js';

export default function ProfileMenu({ compact = false }) {
  const { profile, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  if (!profile) return null;

  const initials = getInitials(profile.full_name, profile.email?.[0]?.toUpperCase() || 'U');
  const avatarTone = getAvatarTone(profile.id || profile.email);
  const isAdmin = profile.role === 'admin';

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await signOut();
      toast.success('Signed out successfully.');
    } catch (err) {
      toast.error(err?.message || 'Unable to sign out right now.');
    } finally {
      setSigningOut(false);
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`flex w-full items-center gap-3 rounded-lg text-left transition-colors hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 ${
          compact ? 'px-2 py-1.5' : 'px-2.5 py-2'
        }`}
      >
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${avatarTone}`}
        >
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-900">{profile.full_name}</p>
          <p className="truncate text-xs text-slate-500">
            {isAdmin ? 'Administrator' : 'Member'}
            <span aria-hidden="true"> · </span>
            {profile.username ? `@${profile.username}` : profile.email}
          </p>
        </div>
        <MoreVertical className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute bottom-full left-0 right-0 z-40 mb-2 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg"
        >
          <div className="border-b border-slate-100 px-3.5 py-3">
            <p className="truncate text-sm font-semibold text-slate-900">{profile.full_name}</p>
            <p className="truncate text-xs text-slate-500">{profile.email}</p>
            <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-slate-600">
              {isAdmin ? (
                <Shield className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
              ) : (
                <User className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              )}
              <span>{isAdmin ? 'Admin account' : 'Standard user'}</span>
            </div>
          </div>

          <div className="p-1.5">
            <button
              type="button"
              role="menuitem"
              onClick={handleLogout}
              disabled={signingOut}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>{signingOut ? 'Signing out...' : 'Log out'}</span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
