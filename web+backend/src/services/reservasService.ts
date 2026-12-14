import { apiClient, USE_MOCK_API } from '../api/client';
import { ENDPOINTS } from '../api/endpoints';
import type {
  CambiarEstadoReservaPayload,
  CancelarReservaPayload,
  CreateReservaPayload,
  Reserva,
  ReservasQueryParams,
} from '../types';
import { addDays, extractDatePart, getSalaId, getSalaNombre, getServicioNombre } from '../utils/format';
import { delay, mockStore } from './mockData';

export const reservasService = {
  async list(params?: ReservasQueryParams): Promise<Reserva[]> {
    if (USE_MOCK_API) {
      await delay(200);
      let items = [...mockStore.reservas];

      if (params?.fecha) {
        items = items.filter((r) => extractDatePart(r.inicio) === params.fecha);
      }
      if (!params?.incluir_canceladas) {
        items = items.filter((r) => r.estado.toUpperCase() !== 'CANCELADA');
      }
      if (params?.estado) {
        items = items.filter((r) => r.estado.toUpperCase() === params.estado!.toUpperCase());
      }
      if (params?.id_sala) {
        items = items.filter((r) => getSalaId(r.sala) === params.id_sala);
      }
      if (params?.q) {
        const q = params.q.toLowerCase().trim();
        items = items.filter(
          (r) =>
            r.codigo_ref.toLowerCase().includes(q) ||
            r.cliente.nombre.toLowerCase().includes(q) ||
            (r.cliente.telefono ?? '').toLowerCase().includes(q) ||
            getSalaNombre(r.sala).toLowerCase().includes(q) ||
            getServicioNombre(r.servicio).toLowerCase().includes(q),
        );
      }

      return items.sort((a, b) => a.inicio.localeCompare(b.inicio));
    }

    const { data } = await apiClient.get<Reserva[]>(ENDPOINTS.reservas.list, {
      params: {
        ...params,
        incluir_canceladas: params?.incluir_canceladas ?? true,
      },
    });
    return Array.isArray(data) ? data : [];
  },

  /**
   * Consulta varios días consecutivos (el backend FastAPI filtra por un único `fecha` por petición).
   */
  async listRange(startDate: string, days: number, baseParams?: Omit<ReservasQueryParams, 'fecha'>): Promise<Reserva[]> {
    const dates = Array.from({ length: days }, (_, i) => addDays(startDate, i));
    const batches = await Promise.all(
      dates.map((fecha) =>
        this.list({
          ...baseParams,
          fecha,
          incluir_canceladas: baseParams?.incluir_canceladas ?? true,
        }),
      ),
    );
    const unique = new Map<number, Reserva>();
    batches.flat().forEach((r) => unique.set(r.id_reserva, r));
    return Array.from(unique.values()).sort((a, b) => a.inicio.localeCompare(b.inicio));
  },

  async getById(id: number): Promise<Reserva> {
    if (USE_MOCK_API) {
      await delay(140);
      const found = mockStore.reservas.find((r) => r.id_reserva === id);
      if (!found) throw new Error('Reserva no encontrada.');
      return { ...found };
    }

    const { data } = await apiClient.get<Reserva>(ENDPOINTS.reservas.detail(id));
    return data;
  },

  async create(payload: CreateReservaPayload): Promise<Reserva> {
    if (USE_MOCK_API) {
      await delay(250);
      const servicio = mockStore.servicios.find((s) => s.id_servicio === payload.id_servicio);
      if (!servicio) throw new Error('Servicio seleccionado no válido.');
      const sala = payload.id_sala
        ? servicio.salas.find((s) => s.id_sala === payload.id_sala)
        : servicio.salas[0];
      if (!sala) throw new Error('Sala seleccionada no disponible para este servicio.');

      const cliente = mockStore.clientes.find((c) => c.id_usuario === payload.id_usuario);
      if (!cliente) {
        throw new Error('Debes indicar un cliente válido (id_usuario).');
      }

      const startDt = new Date(payload.inicio);
      const endDt = new Date(startDt.getTime() + servicio.duracion_min * 60_000);
      const id = mockStore.nextReservaId++;

      const pad = (n: number) => String(n).padStart(2, '0');
      const finIso = `${endDt.getFullYear()}-${pad(endDt.getMonth() + 1)}-${pad(endDt.getDate())}T${pad(endDt.getHours())}:${pad(endDt.getMinutes())}:00+01:00`;

      const nueva: Reserva = {
        id_reserva: id,
        codigo_ref: `VC2A${String(id).padStart(3, '0')}`,
        cliente: {
          id_usuario: cliente.id_usuario,
          nombre: cliente.nombre,
          telefono: cliente.telefono,
          pendiente_registro: cliente.pendiente_registro,
        },
        sala: {
          id_sala: sala.id_sala,
          nombre: sala.nombre,
          id_zona: servicio.id_zona,
          zona: servicio.zona,
        },
        servicio: {
          id_servicio: servicio.id_servicio,
          nombre: servicio.nombre,
          id_zona: servicio.id_zona,
          zona: servicio.zona,
        },
        estado: 'CONFIRMADA',
        origen: payload.origen || 'RECEPCION',
        inicio: payload.inicio,
        fin: finIso,
        duracion_aplicada_min: servicio.duracion_min,
        precio_aplicado: servicio.precio_orientativo,
        fecha_creacion: new Date().toISOString(),
        cancelada_en: null,
        cancelada_por: null,
        motivo_cancelacion: null,
      };

      mockStore.reservas.push(nueva);
      return nueva;
    }

    const { data } = await apiClient.post<Reserva>(ENDPOINTS.reservas.create, payload);
    return data;
  },

  async cancelar(id: number, payload: CancelarReservaPayload): Promise<Reserva> {
    if (USE_MOCK_API) {
      await delay(220);
      const target = mockStore.reservas.find((r) => r.id_reserva === id);
      if (!target) throw new Error('Reserva no encontrada.');
      target.estado = 'CANCELADA';
      target.cancelada_en = new Date().toISOString();
      target.cancelada_por = 3;
      target.motivo_cancelacion = payload.motivo;
      return { ...target };
    }

    const { data } = await apiClient.patch<Reserva>(ENDPOINTS.reservas.cancelar(id), payload);
    return data;
  },

  async cambiarEstado(id: number, payload: CambiarEstadoReservaPayload): Promise<Reserva> {
    if (USE_MOCK_API) {
      await delay(200);
      const target = mockStore.reservas.find((r) => r.id_reserva === id);
      if (!target) throw new Error('Reserva no encontrada.');
      target.estado = payload.estado;
      return { ...target };
    }

    const { data } = await apiClient.patch<Reserva>(ENDPOINTS.reservas.cambiarEstado(id), payload);
    return data;
  },
};
