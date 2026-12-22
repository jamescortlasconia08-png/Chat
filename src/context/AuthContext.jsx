import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [authError, setAuthError] = useState(null);
  const mountedRef = useRef(true);

  const fetchProfile = useCallback(async (userId) => {
    if (!supabase || !userId) {
      if (mountedRef.current) setProfile(null);
      return null;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, email, username, role, created_at')
      .eq('id', userId)
      .single();

    if (error) {
      if (mountedRef.current) {
        setAuthError(
          error.code === 'PGRST116'
            ? 'Your account profile has not been initialized yet. Contact your administrator.'
            : 'Unable to load your profile. Verify your Supabase schema and RLS policies.'
        );
        setProfile(null);
      }
      return null;
    }

    if (mountedRef.current) {
      setAuthError(null);
      setProfile(data);
    }
    return data;
  }, []);

  useEffect(() => {
    mountedRef.current = true;

    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return () => {
        mountedRef.current = false;
      };
    }

    let initialized = false;

    const bootstrapSession = async () => {
      try {
        const {
          data: { session: currentSession },
          error,
        } = await supabase.auth.getSession();

        if (error) {
          throw error;
        }

        if (!mountedRef.current) return;

        setSession(currentSession);
        setUser(currentSession?.user ?? null);

        if (currentSession?.user) {
          await fetchProfile(currentSession.user.id);
        } else {
          setProfile(null);
        }
      } catch (err) {
        if (mountedRef.current) {
          setAuthError(err?.message || 'Unable to restore session.');
          setSession(null);
          setUser(null);
          setProfile(null);
        }
      } finally {
        initialized = true;
        if (mountedRef.current) setLoading(false);
      }
    };

    bootstrapSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mountedRef.current) return;

      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      if (!nextSession?.user) {
        setProfile(null);
        setAuthError(null);
        if (initialized) setLoading(false);
        return;
      }

      if (initialized) {
        // Avoid calling async Supabase queries synchronously inside onAuthStateChange callback lock
        setTimeout(() => {
          if (mountedRef.current) {
            fetchProfile(nextSession.user.id);
          }
        }, 0);
      }
    });

    return () => {
      mountedRef.current = false;
      subscription.unsubscribe();
    };
  }, [fetchProfile]);

  const signIn = useCallback(
    async (rawIdentifier, password) => {
      if (!isSupabaseConfigured || !supabase) {
        throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your environment.');
      }

      const identifier = (rawIdentifier || '').trim();
      if (!identifier || !password) {
        throw new Error('Please enter your email or username and password.');
      }

      let emailToUse = identifier.toLowerCase();

      if (!identifier.includes('@')) {
        const { data: resolvedEmail, error: rpcError } = await supabase.rpc('resolve_login_email', {
          p_identifier: identifier.toLowerCase(),
        });

        if (rpcError || !resolvedEmail) {
          throw new Error('Invalid email/username or password.');
        }

        emailToUse = resolvedEmail;
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: emailToUse,
        password,
      });

      if (error || !data?.user) {
        throw new Error('Invalid email/username or password.');
      }

      const userProfile = await fetchProfile(data.user.id);
      if (!userProfile) {
        await supabase.auth.signOut();
        throw new Error('Your account profile could not be loaded. Verify the database setup.');
      }

      setSession(data.session);
      setUser(data.user);
      setProfile(userProfile);
      setAuthError(null);

      return { session: data.session, user: data.user, profile: userProfile };
    },
    [fetchProfile]
  );

  const signOut = useCallback(async () => {
    if (!supabase) {
      setSession(null);
      setUser(null);
      setProfile(null);
      return;
    }

    const { error } = await supabase.auth.signOut();
    if (error) {
      throw error;
    }
    setSession(null);
    setUser(null);
    setProfile(null);
    setAuthError(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!user?.id) return null;
    return fetchProfile(user.id);
  }, [user?.id, fetchProfile]);

  const value = {
    session,
    user,
    profile,
    role: profile?.role ?? null,
    isAdmin: profile?.role === 'admin',
    isConfigured: isSupabaseConfigured,
    loading,
    authError,
    signIn,
    signOut,
    refreshProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
