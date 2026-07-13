import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { auth as authApi } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('mc_user');
    if (!saved) return null;
    try {
      const parsed = JSON.parse(saved);
      // Failsafe: Jika format user lama/nyangkut dan tidak punya role, paksa logout
      if (!parsed || !parsed.role) {
        localStorage.removeItem('mc_user');
        return null;
      }
      return parsed;
    } catch {
      localStorage.removeItem('mc_user');
      return null;
    }
  });

  const [activeSC, setActiveSC] = useState(() => {
    const saved = localStorage.getItem('mc_sc');
    return saved || null;
  });

  function switchSC(scId) {
    setActiveSC(scId);
    localStorage.setItem('mc_sc', scId);
  }

  // Auto-refresh user profile on load to ensure relationships (sc, departemen) are up-to-date
  useEffect(() => {
    if (user && user.id) {
      authApi.me()
        .then((res) => {
          if (res && res.user) {
            setUser(res.user);
            localStorage.setItem('mc_user', JSON.stringify(res.user));

            // Jika admin wilayah (sc_id di-set), paksa activeSC ke sc_id user
            if (res.user.role === 'admin' && res.user.sc_id) {
              setActiveSC(res.user.sc_id);
              localStorage.setItem('mc_sc', res.user.sc_id);
            }
          }
        })
        .catch(() => {
          // Abaikan atau auto-logout jika token invalid
        });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = useCallback(async (username, password) => {
    try {
      const data = await authApi.login(username, password);
      if (!data?.user) return { success: false, message: 'Login gagal.' };

      const safeUser = data.user;
      setUser(safeUser);
      localStorage.setItem('mc_user', JSON.stringify(safeUser));

      // Admin wilayah: sc_id sudah fix, tidak boleh switch
      // Admin super: bisa switch SC bebas
      const defaultSC = safeUser.sc?.id ?? safeUser.sc_id ?? null;
      setActiveSC(defaultSC);
      if (defaultSC) localStorage.setItem('mc_sc', defaultSC);

      return { success: true, user: safeUser };
    } catch (err) {
      return { success: false, message: err.message };
    }
  }, []);

  function logout() {
    authApi.logout(); // hapus token + redirect ke /login
    setUser(null);
    setActiveSC(null);
    localStorage.removeItem('mc_user');
    localStorage.removeItem('mc_sc');
  }

  // ── Role helpers ──────────────────────────────────────────────────────────
  const isAdmin = user?.role === 'admin';

  // Admin Wilayah = admin dengan sc_id ter-assign (hanya kelola SC-nya sendiri)
  const isAdminWilayah = isAdmin && !!user?.sc_id;

  // Super Admin = admin tanpa sc_id (akses semua SC)
  const isSuperAdmin = isAdmin && !user?.sc_id;

  const isGL = user?.role === 'gl';
  const isTL = user?.role === 'tl';
  const isOperator = user?.role === 'operator';
  const canManage = isAdmin || isGL;

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        logout,
        isAdmin,
        isAdminWilayah,
        isSuperAdmin,
        isGL,
        isTL,
        isOperator,
        canManage,
        activeSC,
        switchSC,
        // Keep backwards compat
        isGLTL: isGL || isTL,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
