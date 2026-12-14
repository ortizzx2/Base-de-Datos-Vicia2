import { apiClient, USE_MOCK_API } from '../api/client';
import { ENDPOINTS } from '../api/endpoints';
import type {
  LoginPayload,
  LoginResponse,
  UpdatePasswordPayload,
  UpdatePerfilPayload,
  Usuario,
} from '../types';
import { delay, MOCK_STAFF_USERS } from './mockData';

export const authService = {
  async login(payload: LoginPayload): Promise<LoginResponse> {
    if (USE_MOCK_API) {
      await delay(280);
      const found = MOCK_STAFF_USERS.find(
        (u) => (u.email ?? '').toLowerCase() === payload.email.trim().toLowerCase(),
      );
      if (!found || payload.password.length < 4) {
        throw new Error(
          'Credenciales incorrectas. En modo demo usa admin@vicia2.es o recepcion@vicia2.es (clave >= 4 chars).',
        );
      }
      return {
        token: `mock-jwt-${found.id_usuario}-${Date.now()}`,
        usuario: { ...found },
      };
    }

    const { data } = await apiClient.post<LoginResponse>(ENDPOINTS.auth.login, payload);
    return data;
  },

  async getMe(): Promise<Usuario> {
    if (USE_MOCK_API) {
      await delay(150);
      const stored = localStorage.getItem('vicia2_staff_user');
      if (stored) {
        return JSON.parse(stored) as Usuario;
      }
      return { ...MOCK_STAFF_USERS[0] };
    }

    const { data } = await apiClient.get<Usuario>(ENDPOINTS.usuarios.me);
    return data;
  },

  async updateMe(payload: UpdatePerfilPayload): Promise<Usuario> {
    if (USE_MOCK_API) {
      await delay(220);
      const stored = localStorage.getItem('vicia2_staff_user');
      const current: Usuario = stored ? (JSON.parse(stored) as Usuario) : { ...MOCK_STAFF_USERS[0] };
      return {
        ...current,
        nombre: payload.nombre,
        telefono: payload.telefono,
        email: payload.email,
        avatar_url: payload.avatar_url ?? null,
      };
    }

    const { data } = await apiClient.put<Usuario>(ENDPOINTS.usuarios.me, payload);
    return data;
  },

  async updatePassword(payload: UpdatePasswordPayload): Promise<void> {
    if (USE_MOCK_API) {
      await delay(220);
      if (payload.password_nueva.length < 8) {
        throw new Error('La nueva contraseña debe tener al menos 8 caracteres.');
      }
      return;
    }

    await apiClient.put(ENDPOINTS.usuarios.mePassword, payload);
  },
};
