import { apiClient, USE_MOCK_API } from '../api/client';
import { ENDPOINTS } from '../api/endpoints';
import type { DisponibilidadSala, Servicio, ServicioPayload, Zona } from '../types';
import { buildMockDisponibilidad, delay, mockStore } from './mockData';

const CACHE_TTL_MS = 30_000;
let serviciosCache: { key: string; ts: number; data: Servicio[] } | null = null;
let zonasCache: { ts: number; data: Zona[] } | null = null;

function invalidateCatalogCache() {
  serviciosCache = null;
  zonasCache = null;
}

export const serviciosService = {
  /**
   * Para personal (RECEPCION/ADMIN) incluye también los servicios inactivos si `incluirInactivos = true`.
   * Incluye caché ligera en memoria (30s) que se invalida al crear/editar/activar servicios.
   */
  async list(options?: { zona?: number; incluirInactivos?: boolean; force?: boolean }): Promise<Servicio[]> {
    const incluirInactivos = options?.incluirInactivos ?? true;
    const cacheKey = `${options?.zona ?? 'all'}:${incluirInactivos}`;

    if (
      !options?.force &&
      serviciosCache &&
      serviciosCache.key === cacheKey &&
      Date.now() - serviciosCache.ts < CACHE_TTL_MS
    ) {
      return serviciosCache.data;
    }

    if (USE_MOCK_API) {
      await delay(120);
      const data = mockStore.servicios
        .filter((s) => {
          if (options?.zona && s.id_zona !== options.zona) return false;
          if (!incluirInactivos && !s.activo) return false;
          return true;
        })
        .map((s) => ({ ...s, salas: [...s.salas] }));
      serviciosCache = { key: cacheKey, ts: Date.now(), data };
      return data;
    }

    if (!incluirInactivos) {
      const { data } = await apiClient.get<Servicio[]>(ENDPOINTS.servicios.list, {
        params: { activo: true, ...(options?.zona ? { zona: options.zona } : {}) },
      });
      const result = Array.isArray(data) ? data : [];
      serviciosCache = { key: cacheKey, ts: Date.now(), data: result };
      return result;
    }

    const [activosRes, inactivosRes] = await Promise.all([
      apiClient.get<Servicio[]>(ENDPOINTS.servicios.list, {
        params: { activo: true, ...(options?.zona ? { zona: options.zona } : {}) },
      }),
      apiClient
        .get<Servicio[]>(ENDPOINTS.servicios.list, {
          params: { activo: false, ...(options?.zona ? { zona: options.zona } : {}) },
        })
        .catch(() => ({ data: [] as Servicio[] })),
    ]);

    const merged = new Map<number, Servicio>();
    [...(activosRes.data ?? []), ...(inactivosRes.data ?? [])].forEach((s) => {
      merged.set(s.id_servicio, s);
    });
    const result = Array.from(merged.values()).sort(
      (a, b) => a.zona.localeCompare(b.zona) || a.nombre.localeCompare(b.nombre),
    );
    serviciosCache = { key: cacheKey, ts: Date.now(), data: result };
    return result;
  },

  async getById(id: number): Promise<Servicio> {
    if (USE_MOCK_API) {
      await delay(140);
      const found = mockStore.servicios.find((s) => s.id_servicio === id);
      if (!found) throw new Error('Servicio no encontrado.');
      return { ...found, salas: [...found.salas] };
    }

    const { data } = await apiClient.get<Servicio>(ENDPOINTS.servicios.detail(id));
    return data;
  },

  async getDisponibilidad(
    idServicio: number,
    fecha: string,
    idSala?: number,
  ): Promise<DisponibilidadSala[]> {
    if (USE_MOCK_API) {
      await delay(180);
      return buildMockDisponibilidad(idServicio, fecha, idSala);
    }

    const params: Record<string, string | number> = { fecha };
    if (idSala) params.id_sala = idSala;

    const { data } = await apiClient.get<DisponibilidadSala[]>(
      ENDPOINTS.servicios.disponibilidad(idServicio),
      { params },
    );
    return Array.isArray(data) ? data : [];
  },

  async listZonas(serviciosFallback?: Servicio[]): Promise<Zona[]> {
    if (zonasCache && Date.now() - zonasCache.ts < CACHE_TTL_MS) {
      return zonasCache.data;
    }

    if (USE_MOCK_API) {
      await delay(80);
      zonasCache = { ts: Date.now(), data: [...mockStore.zonas] };
      return zonasCache.data;
    }

    try {
      const { data } = await apiClient.get<Zona[]>(ENDPOINTS.zonas.list);
      if (Array.isArray(data) && data.length > 0) {
        zonasCache = { ts: Date.now(), data };
        return data;
      }
    } catch {
      // Fallback derivando de servicios
    }

    const source = serviciosFallback ?? (await this.list());
    const map = new Map<number, Zona>();
    source.forEach((s) => {
      if (!map.has(s.id_zona)) {
        map.set(s.id_zona, { id_zona: s.id_zona, nombre: s.zona });
      }
    });
    const derived = Array.from(map.values());
    zonasCache = { ts: Date.now(), data: derived };
    return derived;
  },

  async create(payload: ServicioPayload): Promise<Servicio> {
    if (USE_MOCK_API) {
      await delay(240);
      const zona = mockStore.zonas.find((z) => z.id_zona === payload.id_zona);
      const allSalas = new Map(
        mockStore.servicios.flatMap((s) => s.salas).map((sl) => [sl.id_sala, sl]),
      );
      const salas = payload.salas
        .map((id) => allSalas.get(id))
        .filter((s): s is { id_sala: number; nombre: string } => Boolean(s));

      const nuevo: Servicio = {
        id_servicio: mockStore.nextServicioId++,
        id_zona: payload.id_zona,
        zona: zona?.nombre ?? 'General',
        nombre: payload.nombre,
        descripcion: payload.descripcion ?? null,
        duracion_min: payload.duracion_min,
        precio_orientativo: payload.precio_orientativo,
        activo: true,
        asignacion_sala: payload.asignacion_sala,
        salas: salas.length > 0 ? salas : [{ id_sala: 1, nombre: 'Sala PC 1' }],
      };
      mockStore.servicios.push(nuevo);
      return nuevo;
    }

    const { data } = await apiClient.post<Servicio>(ENDPOINTS.servicios.create, payload);
    invalidateCatalogCache();
    return data;
  },

  async update(id: number, payload: ServicioPayload): Promise<Servicio> {
    if (USE_MOCK_API) {
      await delay(220);
      const idx = mockStore.servicios.findIndex((s) => s.id_servicio === id);
      if (idx === -1) throw new Error('Servicio no encontrado.');
      const current = mockStore.servicios[idx];
      const zona = mockStore.zonas.find((z) => z.id_zona === payload.id_zona);
      const allSalas = new Map(
        mockStore.servicios.flatMap((s) => s.salas).map((sl) => [sl.id_sala, sl]),
      );
      const salas = payload.salas
        .map((sid) => allSalas.get(sid))
        .filter((s): s is { id_sala: number; nombre: string } => Boolean(s));

      const updated: Servicio = {
        ...current,
        id_zona: payload.id_zona,
        zona: zona ? zona.nombre : current.zona,
        nombre: payload.nombre,
        descripcion: payload.descripcion ?? null,
        duracion_min: payload.duracion_min,
        precio_orientativo: payload.precio_orientativo,
        asignacion_sala: payload.asignacion_sala,
        salas: salas.length > 0 ? salas : current.salas,
      };
      mockStore.servicios[idx] = updated;
      return { ...updated };
    }

    const { data } = await apiClient.put<Servicio>(ENDPOINTS.servicios.update(id), payload);
    invalidateCatalogCache();
    return data;
  },

  async toggleActivo(id: number, activo: boolean): Promise<Servicio> {
    if (USE_MOCK_API) {
      await delay(180);
      const target = mockStore.servicios.find((s) => s.id_servicio === id);
      if (!target) throw new Error('Servicio no encontrado.');
      target.activo = activo;
      return { ...target, salas: [...target.salas] };
    }

    const { data } = await apiClient.patch<Servicio>(ENDPOINTS.servicios.toggleActivo(id), {
      activo,
    });
    invalidateCatalogCache();
    return data;
  },
};
