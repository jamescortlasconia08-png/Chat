import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase.js';

export function useAdminConversations(adminId) {
  const [users, setUsers] = useState([]);
  const [conversationsByUserId, setConversationsByUserId] = useState({});
  const [latestMessagesByConvId, setLatestMessagesByConvId] = useState({});
  const [unreadCountsByConvId, setUnreadCountsByConvId] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const seenMessageIdsRef = useRef(new Set());
  const conversationsRef = useRef({});
  const hasConnectedOnceRef = useRef(false);

  useEffect(() => {
    conversationsRef.current = conversationsByUserId;
  }, [conversationsByUserId]);

  const loadDirectory = useCallback(async (showSpinner = true) => {
    if (!supabase || !adminId) {
      setLoading(false);
      return;
    }

    if (showSpinner) setLoading(true);
    setError(null);

    try {
      const [profilesRes, convsRes] = await Promise.all([
        supabase
          .from('profiles')
          .select('id, full_name, email, username, role, created_at')
          .eq('role', 'user')
          .order('created_at', { ascending: false }),
        supabase
          .from('conversations')
          .select('id, admin_id, user_id, created_at')
          .eq('admin_id', adminId),
      ]);

      if (profilesRes.error) throw profilesRes.error;
      if (convsRes.error) throw convsRes.error;

      const userRows = profilesRes.data ?? [];
      const convRows = convsRes.data ?? [];

      const convMap = {};
      const convIds = [];
      for (const conv of convRows) {
        convMap[conv.user_id] = conv;
        convIds.push(conv.id);
      }

      const latestMap = {};
      const unreadMap = {};

      if (convIds.length > 0) {
        const [messagesRes, unreadRes] = await Promise.all([
          supabase
            .from('messages')
            .select('id, conversation_id, sender_id, receiver_id, content, created_at, is_read')
            .in('conversation_id', convIds)
            .order('created_at', { ascending: false }),
          supabase
            .from('messages')
            .select('id, conversation_id')
            .in('conversation_id', convIds)
            .eq('receiver_id', adminId)
            .eq('is_read', false),
        ]);

        if (messagesRes.error) throw messagesRes.error;
        if (unreadRes.error) throw unreadRes.error;

        const nextSeen = new Set();
        for (const msg of messagesRes.data ?? []) {
          nextSeen.add(msg.id);
          if (!latestMap[msg.conversation_id]) {
            latestMap[msg.conversation_id] = msg;
          }
        }
        seenMessageIdsRef.current = nextSeen;

        for (const row of unreadRes.data ?? []) {
          unreadMap[row.conversation_id] = (unreadMap[row.conversation_id] || 0) + 1;
        }
      }

      setUsers(userRows);
      setConversationsByUserId(convMap);
      setLatestMessagesByConvId(latestMap);
      setUnreadCountsByConvId(unreadMap);
    } catch (err) {
      setError(err?.message || 'Unable to load users and conversations.');
    } finally {
      setLoading(false);
    }
  }, [adminId]);

  useEffect(() => {
    hasConnectedOnceRef.current = false;
    loadDirectory(true);
  }, [loadDirectory]);

  useEffect(() => {
    if (!supabase || !adminId) return undefined;

    const channel = supabase
      .channel(`admin-directory-${adminId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'profiles' },
        (payload) => {
          const newProfile = payload.new;
          if (!newProfile || newProfile.role !== 'user') return;
          setUsers((prev) => {
            if (prev.some((u) => u.id === newProfile.id)) return prev;
            return [newProfile, ...prev];
          });
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles' },
        (payload) => {
          const updated = payload.new;
          if (!updated) return;
          setUsers((prev) => {
            if (updated.role !== 'user') {
              return prev.filter((u) => u.id !== updated.id);
            }
            const exists = prev.some((u) => u.id === updated.id);
            if (!exists) return [updated, ...prev];
            return prev.map((u) => (u.id === updated.id ? { ...u, ...updated } : u));
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'conversations',
          filter: `admin_id=eq.${adminId}`,
        },
        (payload) => {
          const conv = payload.new;
          if (!conv) return;
          setConversationsByUserId((prev) => ({
            ...prev,
            [conv.user_id]: conv,
          }));
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => {
          const msg = payload.new;
          if (!msg) return;

          // Only track messages belonging to this admin's conversations
          if (msg.sender_id !== adminId && msg.receiver_id !== adminId) return;

          if (seenMessageIdsRef.current.has(msg.id)) return;
          seenMessageIdsRef.current.add(msg.id);

          setLatestMessagesByConvId((prev) => {
            const existing = prev[msg.conversation_id];
            if (existing && new Date(existing.created_at) > new Date(msg.created_at)) {
              return prev;
            }
            return { ...prev, [msg.conversation_id]: msg };
          });

          if (msg.receiver_id === adminId && !msg.is_read) {
            setUnreadCountsByConvId((prev) => ({
              ...prev,
              [msg.conversation_id]: (prev[msg.conversation_id] || 0) + 1,
            }));
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'messages' },
        (payload) => {
          const updated = payload.new;
          const previous = payload.old;
          if (!updated || updated.receiver_id !== adminId) return;

          setLatestMessagesByConvId((prev) => {
            const existing = prev[updated.conversation_id];
            if (!existing || existing.id !== updated.id) return prev;
            return { ...prev, [updated.conversation_id]: { ...existing, ...updated } };
          });

          if (updated.is_read && previous?.is_read === false) {
            setUnreadCountsByConvId((prev) => {
              const nextCount = Math.max(0, (prev[updated.conversation_id] || 0) - 1);
              return { ...prev, [updated.conversation_id]: nextCount };
            });
          } else if (updated.is_read) {
            // Re-sync accurately when payload.old lacks is_read (default replica identity)
            supabase
              .from('messages')
              .select('id', { count: 'exact', head: true })
              .eq('conversation_id', updated.conversation_id)
              .eq('receiver_id', adminId)
              .eq('is_read', false)
              .then(({ count }) => {
                if (typeof count === 'number') {
                  setUnreadCountsByConvId((prev) => ({
                    ...prev,
                    [updated.conversation_id]: count,
                  }));
                }
              });
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          if (hasConnectedOnceRef.current) {
            loadDirectory(false);
          } else {
            hasConnectedOnceRef.current = true;
          }
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [adminId, loadDirectory]);

  const ensureConversation = useCallback(
    async (userId) => {
      if (!supabase || !adminId || !userId) return null;

      const existing = conversationsRef.current[userId];
      if (existing) return existing;

      const { data: fetched, error: fetchError } = await supabase
        .from('conversations')
        .select('id, admin_id, user_id, created_at')
        .eq('admin_id', adminId)
        .eq('user_id', userId)
        .maybeSingle();

      if (fetchError) throw fetchError;
      if (fetched) {
        setConversationsByUserId((prev) => ({ ...prev, [userId]: fetched }));
        return fetched;
      }

      const { data: created, error: createError } = await supabase
        .from('conversations')
        .insert({ admin_id: adminId, user_id: userId })
        .select('id, admin_id, user_id, created_at')
        .single();

      if (createError) throw createError;
      setConversationsByUserId((prev) => ({ ...prev, [userId]: created }));
      return created;
    },
    [adminId]
  );

  const registerCreatedUser = useCallback((newUser, newConversation) => {
    if (newUser) {
      setUsers((prev) => {
        if (prev.some((u) => u.id === newUser.id)) return prev;
        return [newUser, ...prev];
      });
    }
    if (newConversation) {
      setConversationsByUserId((prev) => ({
        ...prev,
        [newConversation.user_id]: newConversation,
      }));
    }
  }, []);

  const markConversationReadLocally = useCallback((conversationId) => {
    if (!conversationId) return;
    setUnreadCountsByConvId((prev) => {
      if (!prev[conversationId]) return prev;
      return { ...prev, [conversationId]: 0 };
    });
  }, []);

  const directoryItems = useMemo(() => {
    return users
      .map((u) => {
        const conversation = conversationsByUserId[u.id] || null;
        const latestMessage = conversation ? latestMessagesByConvId[conversation.id] || null : null;
        const unreadCount = conversation ? unreadCountsByConvId[conversation.id] || 0 : 0;
        const activityTime = latestMessage?.created_at || conversation?.created_at || u.created_at;

        return {
          user: u,
          conversation,
          latestMessage,
          unreadCount,
          activityTime,
        };
      })
      .sort((a, b) => {
        const aTime = a.latestMessage ? new Date(a.latestMessage.created_at).getTime() : 0;
        const bTime = b.latestMessage ? new Date(b.latestMessage.created_at).getTime() : 0;
        if (aTime !== bTime) return bTime - aTime;
        return new Date(b.user.created_at).getTime() - new Date(a.user.created_at).getTime();
      });
  }, [users, conversationsByUserId, latestMessagesByConvId, unreadCountsByConvId]);

  const totalUnread = useMemo(
    () => Object.values(unreadCountsByConvId).reduce((sum, count) => sum + (count || 0), 0),
    [unreadCountsByConvId]
  );

  return {
    users,
    directoryItems,
    conversationsByUserId,
    totalUnread,
    loading,
    error,
    reload: () => loadDirectory(true),
    ensureConversation,
    registerCreatedUser,
    markConversationReadLocally,
  };
}
