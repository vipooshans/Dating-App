import { createContext, use, useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';

import { api, ApiError, session } from '@/services/api';
import { tokenStorage } from '@/services/token-storage';
import type { Account, RegisterRequest } from '@/types/api';

export type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  /** A saved session exists but the server could not be reached to restore it. */
  | { status: 'offline'; message: string }
  | { status: 'signedIn'; user: Account };

interface AuthContextValue {
  state: AuthState;
  /** The signed-in user. Only use inside signed-in screens. */
  user: Account | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: RegisterRequest) => Promise<void>;
  /** Ends this device's session. Never fails: local tokens are always cleared. */
  signOut: () => Promise<void>;
  signOutEverywhere: () => Promise<void>;
  deleteAccount: (password: string) => Promise<void>;
  /** Replaces the cached account after a change (e.g. email verified). */
  setUser: (user: Account) => void;
  /** Retries restoring the saved session (after `offline`). */
  retry: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Restores the saved session at launch. Offline is kept apart from signed out so a dead network doesn't log you out. */
async function restoreSession(): Promise<AuthState> {
  try {
    const result = await session.refresh();
    return { status: 'signedIn', user: result.user };
  } catch (err) {
    if (err instanceof ApiError && (err.isNetworkError || err.status >= 500)) {
      return { status: 'offline', message: err.message };
    }
    return { status: 'signedOut' };
  }
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<AuthState>({ status: 'loading' });

  useEffect(() => {
    session.setOnSessionEnded(() => setState({ status: 'signedOut' }));
    void restoreSession().then(setState);
    return () => session.setOnSessionEnded(undefined);
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await api.auth.login(email, password);
    await session.start(result);
    setState({ status: 'signedIn', user: result.user });
  }, []);

  const signUp = useCallback(async (input: RegisterRequest) => {
    const result = await api.auth.register(input);
    await session.start(result);
    setState({ status: 'signedIn', user: result.user });
  }, []);

  const signOut = useCallback(async () => {
    const refreshToken = await tokenStorage.getRefreshToken();
    await session.clear();
    setState({ status: 'signedOut' });
    // Best effort: the local session is already gone even if the server can't be reached.
    if (refreshToken) await api.auth.logout(refreshToken).catch(() => {});
  }, []);

  const signOutEverywhere = useCallback(async () => {
    await api.auth.logoutAll();
    await session.clear();
    setState({ status: 'signedOut' });
  }, []);

  const deleteAccount = useCallback(async (password: string) => {
    await api.deleteAccount(password);
    await session.clear();
    setState({ status: 'signedOut' });
  }, []);

  const setUser = useCallback((user: Account) => setState({ status: 'signedIn', user }), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      state,
      user: state.status === 'signedIn' ? state.user : null,
      signIn,
      signUp,
      signOut,
      signOutEverywhere,
      deleteAccount,
      setUser,
      retry: () => {
        setState({ status: 'loading' });
        void restoreSession().then(setState);
      },
    }),
    [state, signIn, signUp, signOut, signOutEverywhere, deleteAccount, setUser],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthContextValue {
  const ctx = use(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
