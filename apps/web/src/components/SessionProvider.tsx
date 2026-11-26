'use client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { usePathname } from 'next/navigation';
import { api, ApiError } from '../lib/api';
export type Account = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: 'LEARNER' | 'TEACHER' | 'ADMIN';
  preferredLanguage: 'hy' | 'en' | 'ru';
};
const Context = createContext<{
  user: Account | null;
  status: 'loading' | 'ready' | 'unavailable';
  refresh: () => Promise<Account | null>;
}>({ user: null, status: 'loading', refresh: async () => null });
export function accountDashboard(role: Account['role']) {
  return role === 'ADMIN'
    ? '/admin/dashboard'
    : role === 'TEACHER'
      ? '/teacher/dashboard'
      : '/learn/dashboard';
}
export function SessionProvider({
  children,
  hasSessionCookie,
}: {
  children: React.ReactNode;
  hasSessionCookie: boolean;
}) {
  const [user, setUser] = useState<Account | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>(
    hasSessionCookie ? 'loading' : 'ready',
  );
  const pathname = usePathname();
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    const current = ++generation.current;
    try {
      const next = await api('/auth/me');
      if (current === generation.current) {
        setUser(next);
        setStatus('ready');
      }
      return next as Account;
    } catch (error) {
      if (current === generation.current) {
        setUser(null);
        setStatus(
          error instanceof ApiError && error.status === 401
            ? 'ready'
            : 'unavailable',
        );
      }
      return null;
    }
  }, []);
  useEffect(() => {
    if (hasSessionCookie || user) void refresh();
  }, [pathname, refresh, hasSessionCookie, user?.id]);
  useEffect(() => {
    const visible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    const changed = () => {
      void refresh();
    };
    document.addEventListener('visibilitychange', visible);
    window.addEventListener('armtec-auth-change', changed);
    return () => {
      document.removeEventListener('visibilitychange', visible);
      window.removeEventListener('armtec-auth-change', changed);
    };
  }, [refresh]);
  return (
    <Context.Provider value={{ user, status, refresh }}>
      {children}
    </Context.Provider>
  );
}
export const useSession = () => useContext(Context);
