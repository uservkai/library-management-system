import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const TOKEN_KEY = 'token';

// A JWT is three base64url parts; the middle one is a JSON payload.
// This only reads it for display and expiry. The server is what verifies the signature.
function decodeToken(token) {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const data = JSON.parse(atob(payload));
    if (data.exp && data.exp * 1000 < Date.now()) return null; // expired
    return { id: data.sub, email: data.email, role: data.role };
  } catch {
    return null;
  }
}

function readStoredToken() {
  const stored = localStorage.getItem(TOKEN_KEY);
  if (stored && decodeToken(stored)) return stored;
  localStorage.removeItem(TOKEN_KEY); // drop missing, malformed or expired tokens
  return null;
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(readStoredToken);
  const user = useMemo(() => (token ? decodeToken(token) : null), [token]);

  // Saves the JWT returned by POST /auth/login so it survives a page refresh
  const login = useCallback((newToken) => {
    localStorage.setItem(TOKEN_KEY, newToken);
    setToken(newToken);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
  }, []);

  const value = useMemo(() => ({ token, user, login, logout }), [token, user, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
