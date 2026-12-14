/**
 * Rutas centralizadas de la API REST de Salón Gaming Vicia2 (Vicia2_API_openapi.yaml).
 */
export const ENDPOINTS = {
  auth: {
    login: '/auth/login',
  },
  usuarios: {
    me: '/usuarios/me',
    mePassword: '/usuarios/me/password',
    list: '/usuarios',
    createRapido: '/usuarios',
  },
  servicios: {
    list: '/servicios',
    detail: (id: number) => `/servicios/${id}`,
    disponibilidad: (id: number) => `/servicios/${id}/disponibilidad`,
    create: '/servicios',
    update: (id: number) => `/servicios/${id}`,
    toggleActivo: (id: number) => `/servicios/${id}/activo`,
  },
  zonas: {
    list: '/zonas',
  },
  reservas: {
    list: '/reservas',
    create: '/reservas',
    detail: (id: number) => `/reservas/${id}`,
    cancelar: (id: number) => `/reservas/${id}/cancelar`,
    cambiarEstado: (id: number) => `/reservas/${id}/estado`,
  },
} as const;
