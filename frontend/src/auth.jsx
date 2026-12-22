import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { request } from './services/api.js';

const AuthContext = createContext(null);

// Holds the signed-in user. The session itself is an HTTP-only cookie set by the backend.
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [sessionEnded, setSessionEnded] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    request('/auth/me', { signal: controller.signal })
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setChecking(false));
    return () => controller.abort();
  }, []);

  const login = useCallback(async (loginId, password) => {
    const signedIn = await request('/auth/login', { method: 'POST', body: { login_id: loginId, password } });
    setSessionEnded(false);
    setUser(signedIn);
    return signedIn;
  }, []);

  const logout = useCallback(async () => {
    try { await request('/auth/logout', { method: 'POST' }); } finally { setUser(null); }
  }, []);

  // Call when any API request returns 401: sends the user back to the sign-in page with a notice.
  const expire = useCallback(() => { setUser(null); setSessionEnded(true); }, []);

  const value = useMemo(() => ({ user, checking, sessionEnded, login, logout, expire }),
    [user, checking, sessionEnded, login, logout, expire]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

export function homePath(user) {
  return user?.role === 'manager' ? '/dashboard' : '/my-claims';
}
