import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase.js';

export function useUserConversation(userId) {
  const [conversation, setConversation] = useState(null);
  const [adminProfile, setAdminProfile] = useState(null);
  const [latestMessage, setLatestMessage] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const seenMessageIdsRef = useRef(new Set());
  const hasConnectedOnceRef = useRef(false);

  const loadConversation = useCallback(async (showSpinner = true) => {
    if (!supabase || !userId) {
      setLoading(false);
      return;
    }

    if (showSpinner) setLoading(true);
    setError(null);

    try {
      const { data: conv, error: convError } = await supabase
        .from('conversations')
        .select('id, admin_id, user_id, created_at')
        .eq('user_id', userId)
        .maybeSingle();

      if (convError) throw convError;

      if (!conv) {
        setConversation(null);
        setAdminProfile(null);
        setLatestMessage(null);
        setUnreadCount(0);
        return;
      }

      const [adminRes, latestRes, unreadRes] = await Promise.all([
        supabase
          .from('profiles')
          .select('id, full_name, email, username, role, created_at')
          .eq('id', conv.admin_id)
          .single(),
        supabase
          .from('messages')
          .select('id, conversation_id, sender_id, receiver_id, content, created_at, is_read')
          .eq('conversation_id', conv.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from('messages')
          .select('id', { count: 'exact', head: true })
          .eq('conversation_id', conv.id)
          .eq('receiver_id', userId)
          .eq('is_read', false),
      ]);

      if (adminRes.error) throw adminRes.error;
      if (latestRes.error) throw latestRes.error;
      if (unreadRes.error) throw unreadRes.error;

      setConversation(conv);
      setAdminProfile(adminRes.data);
      setLatestMessage(latestRes.data || null);
      if (latestRes.data?.id) {
        seenMessageIdsRef.current.add(latestRes.data.id);
      }
      setUnreadCount(unreadRes.count || 0);
    } catch (err) {
      setError(err?.message || 'Unable to load your conversation with the administrator.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    hasConnectedOnceRef.current = false;
    loadConversation(true);
  }, [loadConversation]);

  // Listen for conversation creation if user logged in before Admin initialized it
  useEffect(() => {
    if (!supabase || !userId || conversation?.id) return undefined;

    const convChannel = supabase
      .channel(`user-conv-init-${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'conversations',
          filter: `user_id=eq.${userId}`,
        },
        () => {
          loadConversation(false);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(convChannel);
    };
  }, [userId, conversation?.id, loadConversation]);

  // Listen for live message preview & unread updates inside user's single conversation
  useEffect(() => {
    if (!supabase || !userId || !conversation?.id) return undefined;

    const convId = conversation.id;
    const channel = supabase
      .channel(`user-conv-preview-${convId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${convId}`,
        },
        (payload) => {
          const msg = payload.new;
          if (!msg || seenMessageIdsRef.current.has(msg.id)) return;
          seenMessageIdsRef.current.add(msg.id);

          setLatestMessage((prev) => {
            if (prev && new Date(prev.created_at) > new Date(msg.created_at)) return prev;
            return msg;
          });

          if (msg.receiver_id === userId && !msg.is_read) {
            setUnreadCount((prev) => prev + 1);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${convId}`,
        },
        (payload) => {
          const updated = payload.new;
          if (!updated || updated.receiver_id !== userId) return;
          if (updated.is_read) {
            supabase
              .from('messages')
              .select('id', { count: 'exact', head: true })
              .eq('conversation_id', convId)
              .eq('receiver_id', userId)
              .eq('is_read', false)
              .then(({ count }) => {
                if (typeof count === 'number') setUnreadCount(count);
              });
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          if (hasConnectedOnceRef.current) {
            loadConversation(false);
          } else {
            hasConnectedOnceRef.current = true;
          }
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, conversation?.id, loadConversation]);

  const markReadLocally = useCallback(() => {
    setUnreadCount(0);
  }, []);

  return {
    conversation,
    adminProfile,
    latestMessage,
    unreadCount,
    loading,
    error,
    reload: () => loadConversation(true),
    markReadLocally,
  };
}
