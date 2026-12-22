import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase.js';

export function useChatMessages({ conversationId, currentUserId, recipientId, onMessagesRead }) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(Boolean(conversationId));
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);

  const hasConnectedOnceRef = useRef(false);
  const onMessagesReadRef = useRef(onMessagesRead);

  useEffect(() => {
    onMessagesReadRef.current = onMessagesRead;
  }, [onMessagesRead]);

  const markUnreadAsRead = useCallback(
    async (convId) => {
      if (!supabase || !convId || !currentUserId) return;

      const { error: updateError } = await supabase
        .from('messages')
        .update({ is_read: true })
        .eq('conversation_id', convId)
        .eq('receiver_id', currentUserId)
        .eq('is_read', false);

      if (!updateError) {
        setMessages((prev) =>
          prev.map((m) =>
            m.receiver_id === currentUserId && !m.is_read ? { ...m, is_read: true } : m
          )
        );
        onMessagesReadRef.current?.(convId);
      }
    },
    [currentUserId]
  );

  const loadMessages = useCallback(
    async (showSpinner = true) => {
      if (!supabase || !conversationId || !currentUserId) {
        setMessages([]);
        setLoading(false);
        return;
      }

      if (showSpinner) setLoading(true);
      setError(null);

      try {
        const { data, error: fetchError } = await supabase
          .from('messages')
          .select('id, conversation_id, sender_id, receiver_id, content, created_at, is_read')
          .eq('conversation_id', conversationId)
          .order('created_at', { ascending: true });

        if (fetchError) throw fetchError;

        const rows = data ?? [];
        setMessages(rows);

        const hasUnread = rows.some((m) => m.receiver_id === currentUserId && !m.is_read);
        if (hasUnread) {
          await markUnreadAsRead(conversationId);
        } else {
          onMessagesReadRef.current?.(conversationId);
        }
      } catch (err) {
        setError(err?.message || 'Unable to load conversation messages.');
      } finally {
        setLoading(false);
      }
    },
    [conversationId, currentUserId, markUnreadAsRead]
  );

  useEffect(() => {
    hasConnectedOnceRef.current = false;
    setMessages([]);
    loadMessages(true);
  }, [loadMessages]);

  useEffect(() => {
    if (!supabase || !conversationId || !currentUserId) return undefined;

    const channel = supabase
      .channel(`chat-messages-${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const incoming = payload.new;
          if (!incoming) return;

          setMessages((prev) => {
            if (prev.some((m) => m.id === incoming.id)) return prev;
            return [...prev, incoming];
          });

          if (incoming.receiver_id === currentUserId && !incoming.is_read) {
            markUnreadAsRead(conversationId);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const updated = payload.new;
          if (!updated) return;

          setMessages((prev) =>
            prev.map((m) => (m.id === updated.id ? { ...m, ...updated } : m))
          );
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          if (hasConnectedOnceRef.current) {
            loadMessages(false);
          } else {
            hasConnectedOnceRef.current = true;
          }
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, currentUserId, loadMessages, markUnreadAsRead]);

  const sendMessage = useCallback(
    async (rawContent) => {
      const content = (rawContent || '').trim();
      if (!content) return { ok: false, error: 'Message cannot be empty.' };
      if (!supabase || !conversationId || !currentUserId || !recipientId) {
        return { ok: false, error: 'Conversation is not ready yet.' };
      }

      const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const optimisticMessage = {
        id: tempId,
        conversation_id: conversationId,
        sender_id: currentUserId,
        receiver_id: recipientId,
        content,
        created_at: new Date().toISOString(),
        is_read: false,
        optimistic: true,
      };

      setSending(true);
      setMessages((prev) => [...prev, optimisticMessage]);

      try {
        const { data, error: insertError } = await supabase
          .from('messages')
          .insert({
            conversation_id: conversationId,
            sender_id: currentUserId,
            receiver_id: recipientId,
            content,
            is_read: false,
          })
          .select('id, conversation_id, sender_id, receiver_id, content, created_at, is_read')
          .single();

        if (insertError) throw insertError;

        setMessages((prev) => {
          const alreadyHasServerCopy = prev.some((m) => m.id === data.id);
          if (alreadyHasServerCopy) {
            return prev.filter((m) => m.id !== tempId);
          }
          return prev.map((m) => (m.id === tempId ? data : m));
        });

        return { ok: true, data };
      } catch (err) {
        // Roll back optimistic bubble on failure
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        return {
          ok: false,
          error: err?.message || 'Message failed to send. Please try again.',
        };
      } finally {
        setSending(false);
      }
    },
    [conversationId, currentUserId, recipientId]
  );

  return {
    messages,
    loading,
    error,
    sending,
    sendMessage,
    reload: () => loadMessages(true),
  };
}
