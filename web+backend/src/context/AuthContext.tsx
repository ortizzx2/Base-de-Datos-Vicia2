import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  getApiErrorMessage,
  registerUnauthorizedHandler,
  TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
} from '../api/client';
import { authService } from '../services/authService';
import type { LoginPayload, Usuario } from '../types';
import { esAdmin, esPersonalVicia2 } from '../utils/roles';
import { useToast } from './ToastContext';

export const ACCESO_RESTRINGIDO_MSG = 'Acceso restringido a personal de Vicia2';

interface AuthContextValue {
  usuario: Usuario | null;
  token: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isLoading: boolean;
  login: (payload: LoginPayload) => Promise<void>;
  logout: (silent?: boolean) => void;
  refreshUser: () => Promise<void>;
  setUsuarioLocal: (user: Usuario) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const toast = useToast();
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [usuario, setUsuario] = useState<Usuario | null>(() => {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as Usuario;
      return esPersonalVicia2(parsed.rol) ? parsed : null;
    } catch {
      return null;
    }
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    setToken(null);
    setUsuario(null);
  }, []);

  const logout = useCallback(
    (silent = false) => {
      clearSession();
      if (!silent) {
        toast.info('Has cerrado sesión correctamente.');
      }
    },
    [clearSession, toast],
  );

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      clearSession();
      toast.warning('Tu sesión ha expirado. Vuelve a iniciar sesión para continuar.', 'Sesión expirada');
    });
    return () => registerUnauthorizedHandler(null);
  }, [clearSession, toast]);

  const refreshUser = useCallback(async () => {
    const savedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!savedToken) {
      clearSession();
      return;
    }

    const me = await authService.getMe();
    if (!esPersonalVicia2(me.rol)) {
      clearSession();
      toast.error(ACCESO_RESTRINGIDO_MSG, 'Acceso denegado');
      return;
    }
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(me));
    setUsuario(me);
  }, [clearSession, toast]);

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      const savedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (!savedToken) {
        if (active) setIsLoading(false);
        return;
      }

      try {
        await refreshUser();
      } catch {
        // Si falla con 401 el interceptor ya limpia la sesión; si el servidor no responde, mantenemos usuario cacheado si es personal
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void bootstrap();
    return () => {
      active = false;
    };
  }, [refreshUser]);

  const login = useCallback(
    async (payload: LoginPayload) => {
      const response = await authService.login(payload);

      if (!esPersonalVicia2(response.usuario?.rol)) {
        clearSession();
        throw new Error(ACCESO_RESTRINGIDO_MSG);
      }

      localStorage.setItem(TOKEN_STORAGE_KEY, response.token);
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(response.usuario));
      setToken(response.token);
      setUsuario(response.usuario);
      toast.success(`Bienvenido/a, ${response.usuario.nombre}.`);
    },
    [clearSession, toast],
  );

  const setUsuarioLocal = useCallback((user: Usuario) => {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    setUsuario(user);
  }, []);

  const value: AuthContextValue = {
    usuario,
    token,
    isAuthenticated: Boolean(token && usuario && esPersonalVicia2(usuario.rol)),
    isAdmin: esAdmin(usuario?.rol),
    isLoading,
    login,
    logout,
    refreshUser,
    setUsuarioLocal,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe utilizarse dentro de AuthProvider');
  }
  return ctx;
}

export { getApiErrorMessage };
