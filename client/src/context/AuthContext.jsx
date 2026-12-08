/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useEffect, useRef } from 'react';
import { apiFetch } from '../lib/api';

const AuthContext = createContext(null);

const readSavedToken = () => localStorage.getItem('token')
  || localStorage.getItem('admin_token')
  || sessionStorage.getItem('b8-token')
  || sessionStorage.getItem('b8-teacher-token')
  || null;

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => {
    return (
      readSavedToken()
    );
  });

  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('user') || localStorage.getItem('admin_user');
    try {
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [loading, setLoading] = useState(true);
  const logoutRequestRef = useRef(null);

  // Helper untuk sinkronisasi token dan user di berbagai storage (kompatibel lintas modul)
  const syncTokens = (newToken, newUser) => {
    setToken(newToken);
    setUser(newUser);

    if (newToken) {
      localStorage.setItem('token', newToken);
      localStorage.setItem('admin_token', newToken);
      sessionStorage.setItem('b8-token', newToken);
      sessionStorage.setItem('b8-teacher-token', newToken);
    }

    if (newUser) {
      localStorage.setItem('user', JSON.stringify(newUser));
      localStorage.setItem('admin_user', JSON.stringify(newUser));
      sessionStorage.setItem(
        'b8-auth-v1',
        JSON.stringify({ access_token: newToken, user: newUser })
      );
    }
  };

  const clearTokens = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_user');
    sessionStorage.removeItem('b8-token');
    sessionStorage.removeItem('b8-teacher-token');
    sessionStorage.removeItem('b8-auth-v1');
  };

  // Verifikasi sesi saat aplikasi dimuat
  useEffect(() => {
    let mounted = true;
    const verifySession = async () => {
      const activeToken = readSavedToken();

      if (!activeToken) {
        if (mounted) {
          clearTokens();
          setLoading(false);
        }
        return;
      }

      try {
        const freshUser = await apiFetch('/auth/me');
        const validRoles = ['admin', 'teacher', 'student', 'parent'];

        if (freshUser && validRoles.includes(freshUser.role)) {
          if (mounted) syncTokens(activeToken, freshUser);
        } else {
          throw new Error('Sesi tidak valid');
        }
      } catch {
        if (mounted) clearTokens();
      } finally {
        if (mounted) setLoading(false);
      }
    };

    verifySession();
    return () => { mounted = false; };
  }, []);

    // Logout dari layout B8 (services/auth.js) ikut membersihkan state dan storage milik AuthContext.
  useEffect(() => {
    const onB8Logout = () => clearTokens();
    window.addEventListener('b8-logout', onB8Logout);
    return () => window.removeEventListener('b8-logout', onB8Logout);
  }, []);
  /**
   * Login universal untuk semua role:
   * - admin
   * - teacher
   * - student
   * - parent (menggunakan NIS)
   */
  const login = async ({ identifier, email, password, expectedRole }) => {
    const loginIdentifier = identifier || email;

    const data = await apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        identifier: loginIdentifier,
        email,
        password,
        expectedRole,
      }),
    });

    if (!data?.token || !data?.user) {
      throw new Error('Respons login tidak valid dari server.');
    }

    if (expectedRole && data.user.role !== expectedRole) {
      const roleNames = { admin: 'Admin', teacher: 'Guru', student: 'Siswa', parent: 'Orang Tua' };
      throw new Error(`Akun ini bukan akun ${roleNames[expectedRole] || 'yang dipilih'}.`);
    }

    syncTokens(data.token, data.user);
    return data.user;
  };

  const logout = () => {
    if (logoutRequestRef.current) return logoutRequestRef.current;
    const activeToken = token || readSavedToken();
    if (!activeToken) {
      clearTokens();
      return Promise.resolve();
    }

    const controller = new AbortController();
    const requestTimeout = setTimeout(() => controller.abort(), 8000);
    const request = apiFetch('/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${activeToken}` },
      signal: controller.signal,
    })
      .catch((error) => {
        console.warn('[auth] Audit logout gagal; sesi lokal tetap diakhiri.', {
          status: error?.status || null,
          code: error?.code || null,
        });
      })
      .finally(() => {
        clearTimeout(requestTimeout);
        clearTokens();
        logoutRequestRef.current = null;
      });

    logoutRequestRef.current = request;
    return request;
  };

  const updateProfile = async (profileData) => {
    const updated = await apiFetch('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(profileData),
    });

    syncTokens(token, updated);
    return updated;
  };

  const updatePassword = async (newPassword) => {
    return await apiFetch('/auth/password', {
      method: 'PUT',
      body: JSON.stringify({ newPassword }),
    });
  };

  const updateLocalUser = (partialUser) => {
    if (!user || !partialUser) return;
    syncTokens(token, { ...user, ...partialUser });
  };

  const value = {
    user,
    token,
    role: user?.role || null,
    isAuthenticated: Boolean(token && user && user.role),
    isAdmin: user?.role === 'admin',
    isTeacher: user?.role === 'teacher',
    isStudent: user?.role === 'student',
    isParent: user?.role === 'parent',
    loading,
    login,
    logout,
    updateProfile,
    updateLocalUser,
    updatePassword,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider');
  }
  return context;
}
