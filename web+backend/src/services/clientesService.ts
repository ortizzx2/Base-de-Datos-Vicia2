import { apiClient, USE_MOCK_API } from '../api/client';
import { ENDPOINTS } from '../api/endpoints';
import type { CreateClienteRapidoPayload, Usuario } from '../types';
import { delay, mockStore } from './mockData';

export const clientesService = {
  async list(options?: { q?: string; pendiente_registro?: boolean }): Promise<Usuario[]> {
    if (USE_MOCK_API) {
      await delay(180);
      const q = (options?.q ?? '').trim().toLowerCase();
      return mockStore.clientes
        .filter((c) => {
          if (
            options?.pendiente_registro !== undefined &&
            c.pendiente_registro !== options.pendiente_registro
          ) {
            return false;
          }
          if (!q) return true;
          return (
            c.nombre.toLowerCase().includes(q) ||
            (c.telefono ?? '').toLowerCase().includes(q) ||
            (c.email ?? '').toLowerCase().includes(q)
          );
        })
        .map((c) => ({ ...c }));
    }

    const params: Record<string, string | boolean> = {};
    if (options?.q?.trim()) params.q = options.q.trim();
    if (options?.pendiente_registro !== undefined) {
      params.pendiente_registro = options.pendiente_registro;
    }

    const { data } = await apiClient.get<Usuario[]>(ENDPOINTS.usuarios.list, { params });
    return Array.isArray(data) ? data : [];
  },

  async createRapido(payload: CreateClienteRapidoPayload): Promise<Usuario> {
    if (USE_MOCK_API) {
      await delay(220);
      const nuevo: Usuario = {
        id_usuario: mockStore.nextClienteId++,
        rol: 'CLIENTE',
        nombre: payload.nombre.trim(),
        email: payload.email?.trim() || null,
        telefono: payload.telefono.trim(),
        avatar_url: null,
        activo: true,
        fecha_alta: new Date().toISOString(),
        pendiente_registro: true,
      };
      mockStore.clientes.unshift(nuevo);
      return nuevo;
    }

    const body: CreateClienteRapidoPayload = {
      nombre: payload.nombre.trim(),
      telefono: payload.telefono.trim(),
      ...(payload.email?.trim() ? { email: payload.email.trim() } : {}),
    };

    const { data } = await apiClient.post<Usuario>(ENDPOINTS.usuarios.createRapido, body);
    return data;
  },
};
